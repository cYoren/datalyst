import { z } from 'zod';

const zone = z.string().min(1).max(100).refine((value) => {
    try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; }
}, 'Invalid time zone');
const optionalUnit = z.string().trim().min(1).max(50).nullable();

function offsetMatchesZone(instant: string, timeZone: string): boolean {
    const local = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(instant);
    const date = new Date(instant);
    if (!local || !Number.isFinite(date.getTime())) return false;
    try {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
        }).formatToParts(date);
        const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value;
        return [part('year'), part('month'), part('day'), part('hour'), part('minute'), part('second')]
            .every((value, index) => value === local[index + 1]);
    } catch { return false; }
}

// An offset is required: a wall time without an offset can be ambiguous during DST.
export const doseValues = z.object({
    status: z.enum(['taken', 'skipped', 'missed']),
    occurredAt: z.string().datetime({ offset: true }),
    timeZone: zone,
    amount: z.number().finite().positive().max(1_000_000_000).nullable(),
    unit: optionalUnit,
}).strict().refine((value) => (value.amount === null) === (value.unit === null), {
    message: 'Amount and unit must be provided together', path: ['unit'],
}).refine((value) => value.status === 'taken' || value.amount === null, {
    message: 'Only a taken dose has an amount', path: ['amount'],
}).refine((value) => offsetMatchesZone(value.occurredAt, value.timeZone), {
    message: 'Time offset does not match time zone', path: ['occurredAt'],
});

export const newDose = z.object({ medicationId: z.string().min(1).max(100), requestId: z.string().uuid(), generation: z.number().int().min(0).max(2147483647).default(0), values: doseValues }).strict();
export const cancelDoseRequest = z.object({ medicationId: z.string().min(1).max(100), requestId: z.string().uuid() }).strict();
export const correctDose = z.object({ id: z.string().min(1).max(100), revision: z.number().int().min(1), values: doseValues }).strict();
