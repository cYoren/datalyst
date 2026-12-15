import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { prisma } from '@/lib/prisma';
import { labResultInput, labResultUpdate } from '@/lib/lab-results';

const respond = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET() {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const results = await prisma.labResult.findMany({ where: { userId: user.id }, orderBy: { collectedAt: 'desc' } });
        return respond({ results });
    } catch { return respond({ error: 'unavailable' }, 500); }
}

export async function POST(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const body = labResultInput.safeParse(await request.json().catch(() => null));
        if (!body.success) return respond({ error: 'invalid' }, 400);
        return await prisma.$transaction(async tx => {
            const profiles = await tx.$queryRaw<Array<{ healthDataConsent: boolean }>>`SELECT "healthDataConsent" FROM "User" WHERE id = ${user.id} FOR UPDATE`;
            if (!profiles[0]?.healthDataConsent) return respond({ error: 'consent_required' }, 403);
            const result = await tx.labResult.create({ data: { ...body.data, userId: user.id, collectedAt: new Date(body.data.collectedAt) } });
            return respond(result, 201);
        });
    } catch { return respond({ error: 'unavailable' }, 500); }
}

export async function PATCH(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return respond({ error: 'unauthorized' }, 401);
        const body = labResultUpdate.safeParse(await request.json().catch(() => null));
        if (!body.success) return respond({ error: 'invalid' }, 400);
        return await prisma.$transaction(async tx => {
            const profiles = await tx.$queryRaw<Array<{ healthDataConsent: boolean }>>`SELECT "healthDataConsent" FROM "User" WHERE id = ${user.id} FOR UPDATE`;
            if (!profiles[0]?.healthDataConsent) return respond({ error: 'consent_required' }, 403);
            const where = { id: body.data.id, userId: user.id };
            if (body.data.action === 'delete') {
                const deleted = await tx.labResult.deleteMany({ where });
                return deleted.count ? respond({ ok: true }) : respond({ error: 'not_found' }, 404);
            }
            const updated = await tx.labResult.updateMany({ where, data: { ...body.data.record, collectedAt: new Date(body.data.record.collectedAt) } });
            return updated.count ? respond({ ok: true }) : respond({ error: 'not_found' }, 404);
        });
    } catch { return respond({ error: 'unavailable' }, 500); }
}
