import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { medicationScheduleHistory, medicationScheduleVersion } from '@/lib/medication-schedule';
import { prisma } from '@/lib/prisma';
import { medicationIdQuerySchema } from '@/lib/api-schemas';
import { parseQuery } from '@/lib/api-validation';

const respond = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const append = z.object({ medicationId: z.string().min(1).max(100), expectedLength: z.number().int().min(0).max(999), generation: z.number().int().min(0).max(2147483647), version: medicationScheduleVersion }).strict();

export async function GET(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const parsedQuery = parseQuery(request, medicationIdQuerySchema);
        if (!parsedQuery.success) return respond({ error: 'invalid' }, 400);
        const { medicationId: id } = parsedQuery.data;
        const record = await prisma.medication.findFirst({ where: { id, userId: user.id }, select: { scheduleHistory: true, scheduleGeneration: true } });
        if (!record) return respond({ error: 'not_found' }, 404);
        const history = medicationScheduleHistory.safeParse(record.scheduleHistory);
        return history.success ? respond({ history: history.data, generation: record.scheduleGeneration }) : respond({ error: 'unavailable' }, 500);
    } catch { return respond({ error: 'unavailable' }, 500); }
}

export async function POST(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const input = append.safeParse(await request.json().catch(() => null));
        if (!input.success) return respond({ error: 'invalid' }, 400);
        const result = await prisma.$transaction(async tx => {
            const owners = await tx.$queryRaw<Array<{ healthDataConsent: boolean }>>`SELECT "healthDataConsent" FROM "User" WHERE id = ${user.id} FOR UPDATE`;
            if (!owners[0]?.healthDataConsent) return { error: 'consent_required', status: 403 } as const;
            const record = await tx.medication.findFirst({ where: { id: input.data.medicationId, userId: user.id, archived: false }, select: { id: true, scheduleHistory: true, scheduleGeneration: true } });
            if (!record) return { error: 'not_found', status: 404 } as const;
            if (record.scheduleGeneration !== input.data.generation) return { error: 'generation_expired', status: 409 } as const;
            const current = medicationScheduleHistory.safeParse(record.scheduleHistory);
            if (!current.success) return { error: 'unavailable', status: 500 } as const;
            if (current.data.length !== input.data.expectedLength) return { error: 'conflict', status: 409 } as const;
            const history = medicationScheduleHistory.safeParse([...current.data, input.data.version]);
            if (!history.success) return { error: 'invalid', status: 400 } as const;
            await tx.medication.update({ where: { id: record.id }, data: { scheduleHistory: history.data } });
            return { history: history.data, status: 201 } as const;
        });
        return 'error' in result ? respond({ error: result.error }, result.status) : respond({ history: result.history }, result.status);
    } catch { return respond({ error: 'unavailable' }, 500); }
}

// Invalidate delayed appends before checking history after an uncertain response.
// This remains available after consent withdrawal and does not alter schedule data.
export async function PUT(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const input = z.object({ medicationId: z.string().min(1).max(100) }).strict().safeParse(await request.json().catch(() => null));
        if (!input.success) return respond({ error: 'invalid' }, 400);
        const result = await prisma.$transaction(async tx => {
            const owners = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
            if (!owners.length) return { error: 'unauthorized', status: 401 } as const;
            const record = await tx.medication.findFirst({ where: { id: input.data.medicationId, userId: user.id }, select: { id: true, scheduleGeneration: true } });
            if (!record) return { error: 'not_found', status: 404 } as const;
            if (record.scheduleGeneration === 2147483647) return { error: 'unavailable', status: 503 } as const;
            const updated = await tx.medication.update({ where: { id: record.id }, data: { scheduleGeneration: { increment: 1 } }, select: { scheduleGeneration: true } });
            return { generation: updated.scheduleGeneration } as const;
        });
        return 'error' in result ? respond({ error: result.error }, result.status) : respond(result);
    } catch { return respond({ error: 'unavailable' }, 500); }
}
