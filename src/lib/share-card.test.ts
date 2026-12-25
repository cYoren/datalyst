import { describe, expect, it } from 'vitest';
import { makeTranslate } from '@/i18n/translate';
import { formatPValue, parseShareCardPayload, shareCardView } from './share-card';

const t = makeTranslate('en');

describe('share card payloads', () => {
    it('accepts only valid stored payloads', () => {
        expect(parseShareCardPayload({ kind: 'correlation', n: 21, pValue: 0.004 })).toEqual({
            kind: 'correlation', n: 21, pValue: 0.004,
        });
        expect(parseShareCardPayload({ kind: 'streak', currentStreak: 12, totalDays: 80 })).toEqual({
            kind: 'streak', currentStreak: 12, totalDays: 80,
        });
        expect(parseShareCardPayload({ kind: 'correlation', n: -1, pValue: 0.01 })).toBeNull();
        expect(parseShareCardPayload({ kind: 'streak', currentStreak: 1 })).toBeNull();
        expect(parseShareCardPayload(null)).toBeNull();
    });
});

describe('share card view', () => {
    it('keeps tracker names out of a correlation card unless the owner included them', () => {
        const generic = shareCardView({ kind: 'correlation', n: 21, pValue: 0.004, coefficient: 0.62 }, t);
        expect(generic.headline).toBe('A pattern in my own data');
        expect(generic.sentence).toContain('21 days');
        expect(generic.shareText).toBe('I found a real pattern across 21 days of check-ins with Datalyst.');
        expect(generic.shareText).not.toContain('Sleep');

        const named = shareCardView({
            kind: 'correlation', n: 21, pValue: 0.004, names: ['Sleep', 'Energy'],
        }, t);
        expect(named.headline).toBe('A pattern between Sleep and Energy');
        expect(named.shareText).toContain('Sleep');
        expect(named.shareText).toContain('Energy');
    });

    it('formats p-values and stats honestly', () => {
        expect(formatPValue(0.0004)).toBe('<0.001');
        expect(formatPValue(0.0123)).toBe('0.012');
        const view = shareCardView({ kind: 'correlation', n: 14, pValue: 0.2 }, t);
        expect(view.stats).toEqual([
            { label: 'Paired days', value: '14 days' },
            { label: 'p-value', value: '0.200' },
        ]);
    });

    it('builds a streak card from the streak and total logged days', () => {
        const view = shareCardView({ kind: 'streak', currentStreak: 27, totalDays: 142 }, t);
        expect(view.headline).toBe('27 days in a row');
        expect(view.sentence).toBe('142 days logged in total.');
        expect(view.shareText).toContain('27 days');
    });
});
