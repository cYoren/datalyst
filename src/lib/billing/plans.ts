/**
 * Single source of truth for the Datalyst Pro offer.
 *
 * Product IDs must match the App Store, Google Play and RevenueCat dashboard
 * entries. Prices are the USD list prices; the store and RevenueCat must be
 * configured to match, and the device displays the store's localized price.
 */

export type PlanId = 'monthly' | 'annual' | 'lifetime';

export interface ProPlan {
  id: PlanId;
  productId: string;
  /** USD list price. Stores and RevenueCat must match this amount. */
  priceUsd: number;
  billingPeriod: 'month' | 'year' | 'once';
  /** Trial days shown on the plan card. Annual is the only plan with a trial. */
  trialDays: number | null;
  /** Standard RevenueCat package identifier for this plan. */
  packageIdentifier: string;
}

export const PRO_PLANS: readonly ProPlan[] = [
  {
    id: 'monthly',
    productId: 'datalyst_pro_monthly',
    priceUsd: 7.99,
    billingPeriod: 'month',
    trialDays: null,
    packageIdentifier: '$rc_monthly',
  },
  {
    id: 'annual',
    productId: 'datalyst_pro_annual',
    priceUsd: 39.99,
    billingPeriod: 'year',
    trialDays: 7,
    packageIdentifier: '$rc_annual',
  },
  {
    id: 'lifetime',
    productId: 'datalyst_founder_lifetime',
    priceUsd: 199.99,
    billingPeriod: 'once',
    trialDays: null,
    packageIdentifier: '$rc_lifetime',
  },
] as const;

/** Annual is pre-selected on the Pro page and every paywall. */
export const DEFAULT_PRO_PLAN_ID: PlanId = 'annual';

export const FREE_CAPS = {
  /** Full history stays free because correlations need months of data. */
  history: 'full',
  trackers: 3,
  activeExperiments: 1,
  aiExplanationsPerWeek: 1,
  aiExplanationWindowDays: 7,
  shareWatermark: true,
} as const;

export const PRO_CAPS = {
  history: 'full',
  trackers: null,
  activeExperiments: null,
  aiExplanationsPerWeek: null,
  aiFairUse: true,
  shareWatermark: false,
} as const;

export const REVENUECAT_DEFAULT_ENTITLEMENT = 'pro';
export const REVENUECAT_DEFAULT_OFFERING = 'default';

export function revenueCatEntitlementId(): string {
  return process.env.NEXT_PUBLIC_REVENUECAT_ENTITLEMENT_ID?.trim() || REVENUECAT_DEFAULT_ENTITLEMENT;
}

export function revenueCatOfferingId(): string {
  return process.env.NEXT_PUBLIC_REVENUECAT_OFFERING_ID?.trim() || REVENUECAT_DEFAULT_OFFERING;
}

export type BillingPlatform = 'ios' | 'android' | 'web';

/** Public SDK keys, read with literal env access so Next inlines them in the client bundle. */
export function revenueCatApiKey(platform: BillingPlatform): string | null {
  const value = platform === 'ios'
    ? process.env.NEXT_PUBLIC_REVENUECAT_IOS_API_KEY
    : platform === 'android'
      ? process.env.NEXT_PUBLIC_REVENUECAT_ANDROID_API_KEY
      : process.env.NEXT_PUBLIC_REVENUECAT_WEB_API_KEY;
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function getPlan(id: PlanId): ProPlan {
  const plan = PRO_PLANS.find((candidate) => candidate.id === id);
  if (!plan) throw new Error(`Unknown plan: ${id}`);
  return plan;
}

/**
 * Find the Pro plan for a RevenueCat package. Product ID wins because it is
 * unique per store; the standard package identifier is the fallback.
 */
/** A live store package is the source of truth; plan defaults only fill an unavailable store. */
export function effectiveTrialDays(
  plan: Pick<ProPlan, 'trialDays'>,
  pkg: { trialDays: number | null } | null | undefined,
): number | null {
  return pkg ? pkg.trialDays : plan.trialDays;
}

/** True when a free account has reached a numeric cap. Pro accounts have no cap. */
export function isFreeCapReached(isPro: boolean, currentCount: number, freeCap: number): boolean {
  return !isPro && currentCount >= freeCap;
}

export function planForPackage(input: { productId?: string | null; identifier?: string | null }): ProPlan | null {
  if (input.productId) {
    const byProduct = PRO_PLANS.find((plan) => plan.productId === input.productId);
    if (byProduct) return byProduct;
  }
  if (input.identifier) {
    const byPackage = PRO_PLANS.find((plan) => plan.packageIdentifier === input.identifier);
    if (byPackage) return byPackage;
  }
  return null;
}

/** Keep one package per plan, keyed by plan id, from any RevenueCat offering order. */
export function plansByPackage<T extends { productId: string; identifier: string }>(
  packages: readonly T[],
): Partial<Record<PlanId, T>> {
  const result: Partial<Record<PlanId, T>> = {};
  for (const pkg of packages) {
    const plan = planForPackage(pkg);
    if (plan && !result[plan.id]) result[plan.id] = pkg;
  }
  return result;
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

/** Parse an ISO 8601 duration such as P7D or P1W into days. Returns null when unknown. */
export function trialDaysFromIso(duration: string | null | undefined): number | null {
  if (!duration) return null;
  const match = /^P(?:(\d+)W)?(?:(\d+)D)?$/i.exec(duration);
  if (!match) return null;
  const weeks = Number(match[1] ?? 0);
  const days = Number(match[2] ?? 0);
  const total = weeks * 7 + days;
  return total > 0 ? total : null;
}
