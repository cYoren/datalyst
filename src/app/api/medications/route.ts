import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { medicationInput, medicationUpdate } from '@/lib/medications';
import { prisma } from '@/lib/prisma';

const response = (body: unknown, status = 200) => NextResponse.json(body, {
    status, headers: { 'Cache-Control': 'no-store' },
});

export async function GET() {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return response({ error: 'unauthorized' }, 401);
        const [profile, records] = await Promise.all([
            prisma.user.findUnique({ where: { id: user.id }, select: { healthDataConsent: true } }),
            prisma.medication.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
        ]);
        return response({ ownerId: user.id, consent: profile?.healthDataConsent === true, records });
    } catch {
        return response({ error: 'unavailable' }, 500);
    }
}

export async function POST(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return response({ error: 'unauthorized' }, 401);
        const body = medicationInput.safeParse(await request.json().catch(() => null));
        if (!body.success) return response({ error: 'invalid' }, 400);
        return await prisma.$transaction(async tx => {
            const profiles = await tx.$queryRaw<Array<{ healthDataConsent: boolean }>>`SELECT "healthDataConsent" FROM "User" WHERE id = ${user.id} FOR UPDATE`;
            if (!profiles[0]?.healthDataConsent) return response({ error: 'consent_required' }, 403);
            const record = await tx.medication.create({ data: { ...body.data, userId: user.id } });
            return response(record, 201);
        });
    } catch {
        return response({ error: 'unavailable' }, 500);
    }
}

export async function PATCH(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return response({ error: 'unauthorized' }, 401);
        const body = medicationUpdate.safeParse(await request.json().catch(() => null));
        if (!body.success) return response({ error: 'invalid' }, 400);
        const { id, action } = body.data;
        return await prisma.$transaction(async tx => {
            // Removing or archiving remains possible after consent is withdrawn.
            if (action === 'edit' || action === 'restore' || action === 'refill') {
                const profiles = await tx.$queryRaw<Array<{ healthDataConsent: boolean }>>`SELECT "healthDataConsent" FROM "User" WHERE id = ${user.id} FOR UPDATE`;
                if (!profiles[0]?.healthDataConsent) return response({ error: 'consent_required' }, 403);
            }
            const where = { id, userId: user.id };
            if (action === 'refill') {
                const current = await tx.medication.findFirst({ where, select: { supplyQuantity: true } });
                if (!current) return response({ error: 'not_found' }, 404);
                if (current.supplyQuantity == null) return response({ error: 'supply_not_configured' }, 409);
                const result = await tx.medication.updateMany({ where, data: { supplyQuantity: current.supplyQuantity + body.data.quantity, lastRefilledAt: new Date() } });
                return result.count ? response({ ok: true }) : response({ error: 'not_found' }, 404);
            }
            const result = action === 'delete'
                ? await tx.medication.deleteMany({ where })
                : await tx.medication.updateMany({ where, data: action === 'edit' ? body.data.record : { archived: action === 'archive' } });
            return result.count ? response({ ok: true }) : response({ error: 'not_found' }, 404);
        });
    } catch {
        return response({ error: 'unavailable' }, 500);
    }
}
