import { describe, expect, it } from 'vitest';
import { firstRealCorrelation, isRealCorrelation, shouldOfferAiPro, shouldShowCorrelationPaywall } from './paywall';
import { MIN_PAIRED_DAYS, SIGNIFICANCE_ALPHA } from '@/stats/thresholds';

const real = { pValue: 0.01, n: MIN_PAIRED_DAYS, text: 'Sleep and energy move together' };
const weakP = { pValue: 0.2, n: MIN_PAIRED_DAYS, text: 'Weak' };
const smallN = { pValue: 0.01, n: MIN_PAIRED_DAYS - 1, text: 'Small' };

describe('correlation paywall gating', () => {
  it('accepts only correlations above the engine thresholds', () => {
    expect(isRealCorrelation({ pValue: SIGNIFICANCE_ALPHA, n: MIN_PAIRED_DAYS })).toBe(true);
    expect(isRealCorrelation(weakP)).toBe(false);
    expect(isRealCorrelation(smallN)).toBe(false);
    expect(isRealCorrelation({ pValue: Number.NaN, n: 20 })).toBe(false);
    expect(firstRealCorrelation([weakP, smallN, real])).toBe(real);
  });

  it('shows only once, only for free users, and only after billing is ready', () => {
    const base = { correlations: [real], isPro: false, billingReady: true, alreadySeen: false };
    expect(shouldShowCorrelationPaywall(base)).toBe(true);
    expect(shouldShowCorrelationPaywall({ ...base, isPro: true })).toBe(false);
    expect(shouldShowCorrelationPaywall({ ...base, billingReady: false })).toBe(false);
    expect(shouldShowCorrelationPaywall({ ...base, alreadySeen: true })).toBe(false);
    expect(shouldShowCorrelationPaywall({ ...base, correlations: [weakP, smallN] })).toBe(false);
    expect(shouldShowCorrelationPaywall({ ...base, correlations: [] })).toBe(false);
    expect(shouldShowCorrelationPaywall({ ...base, correlations: null })).toBe(false);
  });

  it('offers Pro on the AI budget wall only to free users', () => {
    expect(shouldOfferAiPro('budget_exceeded', false)).toBe(true);
    expect(shouldOfferAiPro('budget_exceeded', true)).toBe(false);
    expect(shouldOfferAiPro('ready', false)).toBe(false);
    expect(shouldOfferAiPro('rate_limited', false)).toBe(false);
  });
});
