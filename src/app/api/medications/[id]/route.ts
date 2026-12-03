import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/ensure-user';

const updateSchema = z.object({
    genericName: z.string().trim().max(120).optional().nullable(),
    halfLifeHours: z.number().positive().max(100000).optional().nullable(),
    halfLifeSource: z.string().trim().url().max(500).optional().nullable(),
    doseUnit: z.string().trim().min(1).max(30).optional(),
    supplyQuantity: z.number().nonnegative().max(1000000).optional().nullable(),
    supplyUnit: z.string().trim().max(30).optional().nullable(),
    symptomTrackerId: z.string().trim().optional().nullable(),
    labTrackerId: z.string().trim().optional().nullable(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        const { id } = await context.params;
        const parsed = updateSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return NextResponse.json({ error: parsed.error.issues }, { status: 400 });

        const trackerIds = [parsed.data.symptomTrackerId, parsed.data.labTrackerId].filter((value): value is string => Boolean(value));
        if (trackerIds.length) {
            const count = await prisma.habit.count({ where: { id: { in: trackerIds }, userId: user.id, archived: false } });
            if (count !== new Set(trackerIds).size) return NextResponse.json({ error: 'Tracker link is invalid' }, { status: 400 });
        }

        const updated = await prisma.medication.updateMany({ where: { id, userId: user.id }, data: parsed.data });
        if (!updated.count) return NextResponse.json({ error: 'Medication not found' }, { status: 404 });
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Medication update failed:', error);
        return NextResponse.json({ error: 'Could not update medication' }, { status: 400 });
    }
}
