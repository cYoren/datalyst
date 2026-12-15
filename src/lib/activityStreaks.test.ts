import { describe, expect, it } from 'vitest';
import type { ActivityDay } from '@/types';
import { calculateActivityStreaks } from './activityStreaks';

function day(date: string, active: boolean): ActivityDay {
    return { date, completedTrackers: active ? 1 : 0, scheduledTrackers: 1,
        completionPct: active ? 100 : 0, entriesCount: active ? 1 : 0, intensity: active ? 4 : 0 };
}

describe('calculateActivityStreaks', () => {
    it('preserves yesterday’s streak before today’s check-in', () => {
        expect(calculateActivityStreaks([day('2026-10-07', true), day('2026-10-08', true), day('2026-10-09', false)]))
            .toEqual({ activeDays: 2, current: 2, best: 2 });
    });
    it('breaks streaks on missing dates', () => {
        expect(calculateActivityStreaks([day('2026-10-05', true), day('2026-10-07', true), day('2026-10-08', true)]))
            .toEqual({ activeDays: 3, current: 2, best: 2 });
    });
    it('handles empty and inactive series', () => {
        expect(calculateActivityStreaks([])).toEqual({ activeDays: 0, current: 0, best: 0 });
        expect(calculateActivityStreaks([day('2026-10-09', false)])).toEqual({ activeDays: 0, current: 0, best: 0 });
    });
});
