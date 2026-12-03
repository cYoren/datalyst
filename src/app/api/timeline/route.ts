import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/ensure-user';

export async function GET() {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

        const [entries, doses] = await Promise.all([
            prisma.habitEntry.findMany({
                where: { userId: user.id },
                include: { habit: { select: { name: true, icon: true } }, subvariableEntries: true },
                orderBy: { logicalDate: 'desc' },
                take: 100,
            }),
            prisma.medicationDose.findMany({
                where: { userId: user.id },
                include: { medication: { select: { name: true, doseUnit: true } } },
                orderBy: { takenAt: 'desc' },
                take: 100,
            }),
        ]);

        return NextResponse.json({ entries, doses });
    } catch (error) {
        console.error('Timeline failed:', error);
        return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });
    }
}
