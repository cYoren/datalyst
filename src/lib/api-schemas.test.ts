import { describe, expect, it } from 'vitest';
import {
    activityQuerySchema,
    appValueDeleteSchema,
    appValuesWriteSchema,
    logComplianceSchema,
    nativeSessionSchema,
    timelineQuerySchema,
} from './api-schemas';

describe('API request schemas', () => {
    it('accepts native sessions and rejects incomplete credentials', () => {
        expect(nativeSessionSchema.safeParse({ accessToken: 'access', refreshToken: 'refresh' }).success).toBe(true);
        expect(nativeSessionSchema.safeParse({ accessToken: 'access' }).success).toBe(false);
    });

    it('keeps activity defaults while rejecting unsafe ranges', () => {
        expect(activityQuerySchema.parse({}).days).toBe(14);
        expect(activityQuerySchema.parse({ days: '7' }).days).toBe(14);
        expect(activityQuerySchema.safeParse({ days: '365' }).success).toBe(true);
    });

    it('validates compliance dates and finite values', () => {
        expect(logComplianceSchema.safeParse({
            experimentId: 'experiment-1', followedAssignment: true, numericValue: 1, date: '2026-12-05',
        }).success).toBe(true);
        expect(logComplianceSchema.safeParse({
            experimentId: 'experiment-1', followedAssignment: true, numericValue: Number.NaN, date: '2026-12-05',
        }).success).toBe(false);
    });

    it('supports both connected-app write payload forms', () => {
        const value = { date: '2026-12-05', variableKey: 'sleep', value: 8 };
        expect(appValuesWriteSchema.parse([value])).toEqual([value]);
        expect(appValuesWriteSchema.parse({ values: [value] })).toEqual([value]);
        expect(appValueDeleteSchema.safeParse({ date: '2026-12-05', variableKey: 'sleep' }).success).toBe(true);
    });

    it('restricts timeline filters to known values and valid dates', () => {
        expect(timelineQuerySchema.safeParse({ kind: 'lab', from: '2026-12-01' }).success).toBe(true);
        expect(timelineQuerySchema.safeParse({ kind: 'unknown' }).success).toBe(false);
        expect(timelineQuerySchema.safeParse({ from: 'not-a-date' }).success).toBe(false);
    });
});
