import { describe, expect, it } from 'vitest';
import { doseTimeCandidates } from './dose-time';

describe('dose local times', () => {
    it('rejects the daylight-saving spring gap', () => {
        expect(doseTimeCandidates('2026-03-08T02:30', 'America/New_York')).toEqual([]);
    });
    it('returns both fall occurrences in chronological order', () => {
        expect(doseTimeCandidates('2026-11-01T01:30', 'America/New_York')).toEqual([
            '2026-11-01T01:30:00-04:00', '2026-11-01T01:30:00-05:00',
        ]);
    });
    it('handles half-hour transitions and fractional offsets', () => {
        expect(doseTimeCandidates('2026-04-05T01:45', 'Australia/Lord_Howe')).toEqual([
            '2026-04-05T01:45:00+11:00', '2026-04-05T01:45:00+10:30',
        ]);
        expect(doseTimeCandidates('2026-05-01T12:00', 'Asia/Kathmandu')).toEqual(['2026-05-01T12:00:00+05:45']);
    });
    it('rejects invalid dates and zones', () => {
        expect(doseTimeCandidates('2026-02-30T12:00', 'UTC')).toEqual([]);
        expect(doseTimeCandidates('2026-01-01T12:00', 'Bad/Zone')).toEqual([]);
    });
    it('rejects the skipped civil day in Samoa', () => {
        expect(doseTimeCandidates('2011-12-30T12:00', 'Pacific/Apia')).toEqual([]);
        expect(doseTimeCandidates('2011-12-29T12:00', 'Pacific/Apia')).toEqual(['2011-12-29T12:00:00-10:00']);
        expect(doseTimeCandidates('2011-12-31T12:00', 'Pacific/Apia')).toEqual(['2011-12-31T12:00:00+14:00']);
    });
});
