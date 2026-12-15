import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { prisma } from '@/lib/prisma';
import { timelineQuerySchema } from '@/lib/api-schemas';
import { invalidInputResponse, parseQuery } from '@/lib/api-validation';

type Kind = 'medication' | 'lab' | 'tracker';
type TimelineItem = {
    id: string;
    kind: Kind;
    occurredAt: string;
    timeZone: string | null;
    label: string;
    value: string | null;
    source: 'recorded' | 'imported' | 'modeled';
    provenance: string | null;
};

const response = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function dateParam(value: string | null, fallback: Date): Date {
    if (!value) return fallback;
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) throw new Error('invalid_date');
    return date;
}

export async function GET(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return response({ error: 'unauthorized' }, 401);
        const parsedQuery = parseQuery(request, timelineQuerySchema);
        if (!parsedQuery.success) return invalidInputResponse(parsedQuery.error);
        const { from: fromParam, to: toParam, kind } = parsedQuery.data;
        const to = dateParam(toParam ?? null, new Date());
        const defaultFrom = new Date(to); defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 30);
        const from = dateParam(fromParam ?? null, defaultFrom);
        if (from > to || to.getTime() - from.getTime() > 366 * 24 * 60 * 60 * 1000) return response({ error: 'invalid_range' }, 400);

        const [doses, labs, entries] = await Promise.all([
            kind === 'lab' || kind === 'tracker' ? [] : prisma.medicationDose.findMany({
                where: { userId: user.id, occurredAt: { gte: from, lte: to } },
                include: { medication: { select: { substance: true, formulation: true } } },
                orderBy: { occurredAt: 'desc' }, take: 200,
            }),
            kind === 'medication' || kind === 'tracker' ? [] : prisma.labResult.findMany({
                where: { userId: user.id, collectedAt: { gte: from, lte: to } },
                orderBy: { collectedAt: 'desc' }, take: 200,
            }),
            kind === 'medication' || kind === 'lab' ? [] : prisma.habitEntry.findMany({
                where: { userId: user.id, logicalDate: { gte: from, lte: to } },
                include: { habit: { select: { name: true } }, subvariableEntries: { include: { subvariable: { select: { name: true, unit: true } } } } },
                orderBy: { logicalDate: 'desc' }, take: 200,
            }),
        ]);

        const items: TimelineItem[] = [
            ...doses.map(dose => ({
                id: `medication:${dose.id}`, kind: 'medication' as const, occurredAt: dose.occurredAt.toISOString(), timeZone: dose.timeZone,
                label: dose.medication.formulation ? `${dose.medication.substance} · ${dose.medication.formulation}` : dose.medication.substance,
                value: dose.amount == null ? dose.status : `${dose.amount} ${dose.unit ?? ''}`.trim(), source: 'recorded' as const, provenance: null,
            })),
            ...labs.map(result => ({
                id: `lab:${result.id}`, kind: 'lab' as const, occurredAt: result.collectedAt.toISOString(), timeZone: result.timeZone,
                label: result.name, value: `${result.value}${result.unit ? ` ${result.unit}` : ''}`, source: result.source.toLowerCase() as TimelineItem['source'], provenance: result.provenance,
            })),
            ...entries.flatMap(entry => entry.subvariableEntries.length
                ? entry.subvariableEntries.map(value => ({
                    id: `tracker:${value.id}`, kind: 'tracker' as const, occurredAt: entry.logicalDate.toISOString(), timeZone: null,
                    label: `${entry.habit.name} · ${value.subvariable.name}`, value: `${value.rawValue ?? value.numericValue}${value.subvariable.unit ? ` ${value.subvariable.unit}` : ''}`,
                    source: value.source ? 'imported' as const : 'recorded' as const, provenance: value.source,
                }))
                : [{ id: `tracker:${entry.id}`, kind: 'tracker' as const, occurredAt: entry.logicalDate.toISOString(), timeZone: null, label: entry.habit.name, value: entry.note, source: entry.source ? 'imported' as const : 'recorded' as const, provenance: entry.source }]),
        ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, 500);
        return response({ from: from.toISOString(), to: to.toISOString(), items });
    } catch (error) {
        return response({ error: error instanceof Error && error.message === 'invalid_date' ? 'invalid_range' : 'unavailable' }, error instanceof Error && error.message === 'invalid_date' ? 400 : 500);
    }
}
