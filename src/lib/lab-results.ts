import { z } from 'zod';

const timeZone = z.string().trim().min(1).max(100).refine(value => {
    try { new Intl.DateTimeFormat('en', { timeZone: value }).format(0); return true; } catch { return false; }
}, 'Invalid time zone');

export const labResultInput = z.object({
    name: z.string().trim().min(1).max(200),
    value: z.string().trim().min(1).max(200),
    unit: z.string().trim().max(50).nullable(),
    referenceRange: z.string().trim().max(200).nullable(),
    collectedAt: z.string().datetime({ offset: true }),
    timeZone,
    source: z.enum(['RECORDED', 'IMPORTED']),
    provenance: z.string().trim().max(500).nullable(),
    notes: z.string().trim().max(1000).nullable(),
}).strict();

export const labResultUpdate = z.discriminatedUnion('action', [
    z.object({ action: z.literal('edit'), id: z.string().min(1).max(100), record: labResultInput }).strict(),
    z.object({ action: z.literal('delete'), id: z.string().min(1).max(100) }).strict(),
]);
