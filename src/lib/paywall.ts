import { MIN_PAIRED_DAYS, SIGNIFICANCE_ALPHA } from '@/stats/thresholds';

export interface CorrelationLike {
  pValue: number;
  n: number;
}

/**
 * A real correlation clears the same thresholds the engine uses. The dashboard
 * already receives filtered results, and this guard keeps a paywall from
 * firing on incomplete or malformed cached data.
 */
export function isRealCorrelation(correlation: CorrelationLike): boolean {
  return Number.isFinite(correlation.pValue)
    && Number.isFinite(correlation.n)
    && correlation.pValue <= SIGNIFICANCE_ALPHA
    && correlation.n >= MIN_PAIRED_DAYS;
}

export function firstRealCorrelation<T extends CorrelationLike>(correlations: T[] | null | undefined): T | null {
  return correlations?.find(isRealCorrelation) ?? null;
}

export interface CorrelationPaywallInput {
  correlations: CorrelationLike[] | null | undefined;
  isPro: boolean;
  billingReady: boolean;
  alreadySeen: boolean;
}

/** Show the first-correlation paywall once, only for free users and only after billing resolves. */
export function shouldShowCorrelationPaywall({
  correlations,
  isPro,
  billingReady,
  alreadySeen,
}: CorrelationPaywallInput): boolean {
  if (!billingReady || isPro || alreadySeen) return false;
  return firstRealCorrelation(correlations) !== null;
}

/** The AI panel offers Pro when the server refuses an explanation for a free user. */
export function shouldOfferAiPro(state: string, isPro: boolean): boolean {
  return !isPro && state === 'budget_exceeded';
}
