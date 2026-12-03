import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/ensure-user';

const medicationSchema = z.object({
    name: z.string().trim().min(1).max(120),
    genericName: z.string().trim().max(120).optional().nullable(),
    rxCui: z.string().trim().max(40).optional().nullable(),
    halfLifeHours: z.number().positive().max(100000).optional().nullable(),
    halfLifeSource: z.string().trim().url().max(500).optional().nullable(),
    doseUnit: z.string().trim().min(1).max(30).default('mg'),
    supplyQuantity: z.number().nonnegative().max(1000000).optional().nullable(),
    supplyUnit: z.string().trim().max(30).optional().nullable(),
    symptomTrackerId: z.string().trim().optional().nullable(),
    labTrackerId: z.string().trim().optional().nullable(),
});

async function validateTrackerLinks(userId: string, symptomTrackerId?: string | null, labTrackerId?: string | null) {
    const ids = [symptomTrackerId, labTrackerId].filter((id): id is string => Boolean(id));
    if (!ids.length) return;
    const count = await prisma.habit.count({ where: { id: { in: ids }, userId, archived: false } });
    if (count !== new Set(ids).size) throw new Error('Tracker link is invalid');
}

export async function GET() {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const medications = await prisma.medication.findMany({
            where: { userId: user.id },
            include: {
                doses: { orderBy: { takenAt: 'desc' }, take: 100 },
                symptomTracker: {
                    select: {
                        id: true,
                        name: true,
                        entries: { orderBy: { logicalDate: 'desc' }, take: 10, include: { subvariableEntries: true } },
                    },
                },
                labTracker: {
                    select: {
                        id: true,
                        name: true,
                        entries: { orderBy: { logicalDate: 'desc' }, take: 10, include: { subvariableEntries: true } },
                    },
                },
            },
            orderBy: { createdAt: 'asc' },
        });

        return NextResponse.json(medications);
    } catch (error) {
        console.error('Medication list failed:', error);
        return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });
    }
}

export async function POST(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const parsed = medicationSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
        await validateTrackerLinks(user.id, parsed.data.symptomTrackerId, parsed.data.labTrackerId);

        const medication = await prisma.medication.create({
            data: { ...parsed.data, userId: user.id },
        });

        return NextResponse.json(medication, { status: 201 });
    } catch (error) {
        console.error('Medication creation failed:', error);
        return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });
    }
}
