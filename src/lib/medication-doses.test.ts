import { describe, expect, it } from 'vitest';
import { correctDose, newDose as schema } from './medication-doses';

const newDose = { safeParse: (input: object) => schema.safeParse({ requestId: '123e4567-e89b-42d3-a456-426614174000', ...input }) };

const values = {
    status: 'taken',
    occurredAt: '2026-11-01T01:30:00-04:00',
    timeZone: 'America/New_York',
    amount: 1,
    unit: 'tablet',
};

describe('medication dose input', () => {
    it('accepts both occurrences of a repeated daylight-saving wall time', () => {
        expect(newDose.safeParse({ medicationId: 'med-1', values }).success).toBe(true);
        expect(newDose.safeParse({ medicationId: 'med-1', values: { ...values, occurredAt: '2026-11-01T01:30:00-05:00' } }).success).toBe(true);
    });

    it('rejects an ambiguous wall time without an offset and an invalid zone', () => {
        expect(newDose.safeParse({ medicationId: 'med-1', values: { ...values, occurredAt: '2026-11-01T01:30:00' } }).success).toBe(false);
        expect(newDose.safeParse({ medicationId: 'med-1', values: { ...values, timeZone: 'Not/AZone' } }).success).toBe(false);
    });

    it('rejects nonexistent times and offsets inconsistent with the named zone', () => {
        expect(newDose.safeParse({ medicationId: 'med-1', values: { ...values, occurredAt: '2026-03-08T02:30:00-05:00' } }).success).toBe(false);
        expect(newDose.safeParse({ medicationId: 'med-1', values: { ...values, occurredAt: '2026-11-01T01:30:00-06:00' } }).success).toBe(false);
    });

    it('requires amount and unit together and disallows amounts on missed doses', () => {
        expect(newDose.safeParse({ medicationId: 'med-1', values: { ...values, unit: null } }).success).toBe(false);
        expect(newDose.safeParse({ medicationId: 'med-1', values: { ...values, status: 'missed' } }).success).toBe(false);
        expect(newDose.safeParse({ medicationId: 'med-1', values: { ...values, status: 'missed', amount: null, unit: null } }).success).toBe(true);
    });

    it('requires a positive revision for corrections', () => {
        expect(correctDose.safeParse({ id: 'dose-1', revision: 0, values }).success).toBe(false);
        expect(correctDose.safeParse({ id: 'dose-1', revision: 1, values }).success).toBe(true);
    });
});
