import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { cancelDoseRequest, correctDose, newDose } from '@/lib/medication-doses';
import { consumeSupply, doseSupplyUnits, restoreSupply } from '@/lib/medication-supply';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { medicationIdQuerySchema } from '@/lib/api-schemas';
import { parseQuery } from '@/lib/api-validation';

const respond = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const parsedQuery = parseQuery(request, medicationIdQuerySchema);
        if (!parsedQuery.success) return respond({ error: 'invalid' }, 400);
        const { medicationId } = parsedQuery.data;
        const medication = await prisma.medication.findFirst({ where: { id: medicationId, userId: user.id }, select: { id: true, doseGeneration: true } });
        if (!medication) return respond({ error: 'not_found' }, 404);
        const doses = await prisma.medicationDose.findMany({
            where: { medicationId, userId: user.id },
            include: { revisions: { orderBy: { revision: 'asc' } } },
            orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        });
        return respond({ doses, generation: medication.doseGeneration });
    } catch { return respond({ error: 'unavailable' }, 500); }
}

export async function POST(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const input = newDose.safeParse(await request.json().catch(() => null));
        if (!input.success || new Date(input.data.values.occurredAt).getTime() > Date.now() + 60_000) return respond({ error: 'invalid' }, 400);
        const result = await prisma.$transaction(async (tx) => {
            // Serializes with consent withdrawal, which updates this same user row.
            const owners = await tx.$queryRaw<Array<{ healthDataConsent: boolean }>>`SELECT "healthDataConsent" FROM "User" WHERE id = ${user.id} FOR UPDATE`;
            if (!owners[0]?.healthDataConsent) return { error: 'consent_required', status: 403 } as const;
            const cancelled = await tx.cancelledDoseRequest.findUnique({ where: { userId_requestId: { userId: user.id, requestId: input.data.requestId } } });
            if (cancelled) return { error: 'request_cancelled', status: 409 } as const;
            const previous = await tx.medicationDose.findUnique({ where: { userId_requestId: { userId: user.id, requestId: input.data.requestId } }, include: { revisions: { orderBy: { revision: 'asc' } } } });
            if (previous) {
                const initial = previous.revisions[0];
                const value = input.data.values;
                if (previous.medicationId !== input.data.medicationId || !initial || initial.status !== value.status || initial.occurredAt.getTime() !== new Date(value.occurredAt).getTime() || initial.timeZone !== value.timeZone || initial.amount !== value.amount || initial.unit !== value.unit) return { error: 'idempotency_conflict', status: 409 } as const;
                return { dose: previous, status: 200 } as const;
            }
            const medication = await tx.medication.findFirst({ where: { id: input.data.medicationId, userId: user.id, archived: false } });
            if (!medication) return { error: 'not_found', status: 404 } as const;
            if (medication.doseGeneration !== input.data.generation) return { error: 'generation_expired', status: 409 } as const;
            const values = { ...input.data.values, occurredAt: new Date(input.data.values.occurredAt) };
            // The same transaction as the dose keeps the count and the history consistent, and the
            // dose remembers what it really took so a correction can give exactly that back.
            const supplyConsumed = await consumeSupply(tx, { id: medication.id, userId: user.id }, doseSupplyUnits(input.data.values, medication) ?? 0);
            const dose = await tx.medicationDose.create({ data: {
                ...values, medicationId: medication.id, userId: user.id, requestId: input.data.requestId, supplyConsumed,
                revisions: { create: { ...values, revision: 1 } },
            }, include: { revisions: true } });
            return { dose, status: 201 } as const;
        });
        return 'error' in result ? respond({ error: result.error }, result.status) : respond(result.dose, result.status);
    } catch { return respond({ error: 'unavailable' }, 500); }
}

// Advance the medication barrier even when health-data consent is withdrawn.
export async function PUT(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const input = z.object({ medicationId: z.string().min(1).max(100) }).strict().safeParse(await request.json().catch(() => null));
        if (!input.success) return respond({ error: 'invalid' }, 400);
        const result = await prisma.$transaction(async tx => {
            const owners = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
            if (!owners.length) return { error: 'unauthorized', status: 401 } as const;
            const medication = await tx.medication.findFirst({ where: { id: input.data.medicationId, userId: user.id }, select: { id: true, doseGeneration: true } });
            if (!medication) return { error: 'not_found', status: 404 } as const;
            if (medication.doseGeneration === 2147483647) return { error: 'unavailable', status: 503 } as const;
            const updated = await tx.medication.update({ where: { id: medication.id }, data: { doseGeneration: { increment: 1 } }, select: { doseGeneration: true } });
            return { generation: updated.doseGeneration } as const;
        });
        return 'error' in result ? respond({ error: result.error }, result.status) : respond(result);
    } catch { return respond({ error: 'unavailable' }, 500); }
}

// Cancels an uncertain creation without deleting a dose that already committed.
export async function DELETE(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const input = cancelDoseRequest.safeParse(await request.json().catch(() => null));
        if (!input.success) return respond({ error: 'invalid' }, 400);
        const result = await prisma.$transaction(async tx => {
            const owners = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
            if (!owners.length) return { error: 'unauthorized', status: 401 } as const;
            const medication = await tx.medication.findFirst({ where: { id: input.data.medicationId, userId: user.id }, select: { id: true } });
            if (!medication) return { error: 'not_found', status: 404 } as const;
            const previous = await tx.medicationDose.findUnique({ where: { userId_requestId: { userId: user.id, requestId: input.data.requestId } }, select: { medicationId: true } });
            if (previous) return previous.medicationId === medication.id ? { outcome: 'recorded' } as const : { error: 'idempotency_conflict', status: 409 } as const;
            await tx.cancelledDoseRequest.upsert({ where: { userId_requestId: { userId: user.id, requestId: input.data.requestId } }, create: { userId: user.id, requestId: input.data.requestId }, update: {} });
            return { outcome: 'cancelled' } as const;
        });
        return 'error' in result ? respond({ error: result.error }, result.status) : respond(result);
    } catch { return respond({ error: 'unavailable' }, 500); }
}

export async function PATCH(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const input = correctDose.safeParse(await request.json().catch(() => null));
        if (!input.success || new Date(input.data.values.occurredAt).getTime() > Date.now() + 60_000) return respond({ error: 'invalid' }, 400);
        const result = await prisma.$transaction(async (tx) => {
            const owners = await tx.$queryRaw<Array<{ healthDataConsent: boolean }>>`SELECT "healthDataConsent" FROM "User" WHERE id = ${user.id} FOR UPDATE`;
            if (!owners[0]?.healthDataConsent) return { error: 'consent_required', status: 403 } as const;
            const values = { ...input.data.values, occurredAt: new Date(input.data.values.occurredAt) };
            const previous = await tx.medicationDose.findFirst({
                where: { id: input.data.id, userId: user.id },
                select: { medicationId: true, supplyConsumed: true },
            });
            const changed = await tx.medicationDose.updateMany({
                where: { id: input.data.id, userId: user.id, revision: input.data.revision },
                data: { ...values, revision: { increment: 1 } },
            });
            if (!changed.count) {
                const exists = await tx.medicationDose.findFirst({ where: { id: input.data.id, userId: user.id }, select: { id: true } });
                return exists ? { error: 'conflict', status: 409 } as const : { error: 'not_found', status: 404 } as const;
            }
            await tx.medicationDoseRevision.create({ data: { ...values, doseId: input.data.id, revision: input.data.revision + 1 } });
            // Correcting a dose moves the count by the difference between the two records.
            // Give back what the old record really took, then take what the new record needs.
            // A dose written before supply tracking (or imported from an export without the field)
            // has no stored amount: nobody knows what it took, so a correction leaves the count alone.
            if (previous && previous.supplyConsumed !== null) {
                const scope = { id: previous.medicationId, userId: user.id };
                await restoreSupply(tx, scope, previous.supplyConsumed);
                const medication = await tx.medication.findFirst({
                    where: scope,
                    select: { dose: true, doseUnit: true, supplyQuantity: true, supplyUnit: true },
                });
                const supplyConsumed = medication ? await consumeSupply(tx, scope, doseSupplyUnits(input.data.values, medication) ?? 0) : 0;
                await tx.medicationDose.updateMany({ where: { id: input.data.id, userId: user.id }, data: { supplyConsumed } });
            }
            const dose = await tx.medicationDose.findFirst({ where: { id: input.data.id, userId: user.id }, include: { revisions: { orderBy: { revision: 'asc' } } } });
            return { dose, status: 200 } as const;
        });
        return 'error' in result ? respond({ error: result.error }, result.status) : respond(result.dose, result.status);
    } catch { return respond({ error: 'unavailable' }, 500); }
}
