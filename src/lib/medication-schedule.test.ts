import { describe, expect, it } from 'vitest';
import { medicationScheduleHistory, scheduleTimesForDay } from './medication-schedule';

const daily = { effectiveDate: '2026-01-01', timeZone: 'America/New_York', weekdays: [0, 1, 2, 3, 4, 5, 6], times: ['02:30', '01:30'] };

describe('medication schedule civil times', () => {
    // IANA tzdb North America rules: https://data.iana.org/time-zones/tzdb/northamerica
    it('reports missing and repeated times instead of guessing', () => {
        expect(scheduleTimesForDay([daily], '2026-03-08')).toEqual([
            { local: '2026-03-08T01:30', timeZone: daily.timeZone, candidates: ['2026-03-08T01:30:00-05:00'], resolution: 'unique' },
            { local: '2026-03-08T02:30', timeZone: daily.timeZone, candidates: [], resolution: 'gap' },
        ]);
        expect(scheduleTimesForDay([daily], '2026-11-01')[0]).toEqual({ local: '2026-11-01T01:30', timeZone: daily.timeZone, candidates: ['2026-11-01T01:30:00-04:00', '2026-11-01T01:30:00-05:00'], resolution: 'ambiguous' });
    });

    it('uses the new version only on and after its effective date', () => {
        const history = [daily, { ...daily, effectiveDate: '2026-05-01', timeZone: 'Asia/Kathmandu', weekdays: [5], times: ['12:00'] }];
        expect(scheduleTimesForDay(history, '2026-04-30')).toHaveLength(2);
        expect(scheduleTimesForDay(history, '2026-05-01')).toEqual([{ local: '2026-05-01T12:00', timeZone: 'Asia/Kathmandu', candidates: ['2026-05-01T12:00:00+05:45'], resolution: 'unique' }]);
        expect(scheduleTimesForDay(history, '2026-05-02')).toEqual([]);
        expect(scheduleTimesForDay(history, '2025-12-31')).toEqual([]);
    });

    it('rejects invalid or conflicting histories', () => {
        for (const version of [
            { ...daily, effectiveDate: '2026-02-30' }, { ...daily, timeZone: 'Bad/Zone' },
            { ...daily, times: ['25:00'] }, { ...daily, times: ['01:30', '01:30'] },
            { ...daily, weekdays: [0, 0] }, { ...daily, weekdays: [] }, { ...daily, times: [] },
        ]) expect(medicationScheduleHistory.safeParse([version]).success).toBe(false);
        expect(medicationScheduleHistory.safeParse([daily, daily]).success).toBe(false);
        expect(() => scheduleTimesForDay([daily], '2026-02-30')).toThrow();
    });

    it('stops on the effective date and permits a later restart without changing history', () => {
        const stopped = { ...daily, effectiveDate: '2026-05-01', weekdays: [], times: [] };
        const restarted = { ...daily, effectiveDate: '2026-06-01', times: ['08:00'] };
        const history = [daily, stopped, restarted];
        expect(scheduleTimesForDay(history, '2026-04-30')).toHaveLength(2);
        expect(scheduleTimesForDay(history, '2026-05-01')).toEqual([]);
        expect(scheduleTimesForDay(history, '2026-05-31')).toEqual([]);
        expect(scheduleTimesForDay(history, '2026-06-01')).toHaveLength(1);
    });

    it('reports a half-hour DST overlap without choosing an occurrence', () => {
        const version = { ...daily, timeZone: 'Australia/Lord_Howe', times: ['01:45'] };
        expect(scheduleTimesForDay([version], '2026-04-05')[0]).toEqual({ local: '2026-04-05T01:45', timeZone: version.timeZone, candidates: ['2026-04-05T01:45:00+11:00', '2026-04-05T01:45:00+10:30'], resolution: 'ambiguous' });
    });
});
