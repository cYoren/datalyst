import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/ensure-user';

const doseSchema = z.object({
    amount: z.number().positive().max(100000),
    takenAt: z.string().datetime().optional(),
    note: z.string().trim().max(500).optional().nullable(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        const { id } = await context.params;

        const medication = await prisma.medication.findFirst({ where: { id, userId: user.id } });
        if (!medication) return NextResponse.json({ error: 'Medication not found' }, { status: 404 });

        const parsed = doseSchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return NextResponse.json({ error: parsed.error.issues }, { status: 400 });

        const dose = await prisma.medicationDose.create({
            data: {
                userId: user.id,
                medicationId: medication.id,
                amount: parsed.data.amount,
                takenAt: parsed.data.takenAt ? new Date(parsed.data.takenAt) : undefined,
                note: parsed.data.note ?? null,
            },
        });

        return NextResponse.json(dose, { status: 201 });
    } catch (error) {
        console.error('Medication dose failed:', error);
        return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });
    }
}
