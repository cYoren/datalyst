import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PRO_PLAN_ID,
  FREE_CAPS,
  PRO_CAPS,
  PRO_PLANS,
  effectiveTrialDays,
  formatUsd,
  getPlan,
  isFreeCapReached,
  planForPackage,
  plansByPackage,
  revenueCatApiKey,
  revenueCatEntitlementId,
  trialDaysFromIso,
} from './plans';

afterEach(() => vi.unstubAllEnvs());

describe('plan configuration', () => {
  it('lists the three Pro plans with the agreed USD prices and product IDs', () => {
    expect(PRO_PLANS.map((plan) => [plan.id, plan.priceUsd, plan.productId])).toEqual([
      ['monthly', 7.99, 'datalyst_pro_monthly'],
      ['annual', 39.99, 'datalyst_pro_annual'],
      ['lifetime', 199.99, 'datalyst_founder_lifetime'],
    ]);
    expect(DEFAULT_PRO_PLAN_ID).toBe('annual');
  });

  it('puts the 7-day trial only on Annual', () => {
    const trialPlans = PRO_PLANS.filter((plan) => plan.trialDays !== null);
    expect(trialPlans.map((plan) => [plan.id, plan.trialDays])).toEqual([['annual', 7]]);
  });

  it('keeps the free caps and Pro fair use in one place', () => {
    expect(FREE_CAPS).toMatchObject({
      history: 'full',
      trackers: 3,
      activeExperiments: 1,
      aiExplanationsPerWeek: 1,
      aiExplanationWindowDays: 7,
      shareWatermark: true,
    });
    expect(PRO_CAPS.aiFairUse).toBe(true);
    expect(PRO_CAPS.shareWatermark).toBe(false);
  });
});

describe('RevenueCat package mapping', () => {
  it('matches packages by product ID first and standard package identifier second', () => {
    expect(planForPackage({ productId: 'datalyst_pro_annual' })?.id).toBe('annual');
    expect(planForPackage({ productId: 'unknown', identifier: '$rc_lifetime' })?.id).toBe('lifetime');
    expect(planForPackage({ productId: 'unknown', identifier: 'custom' })).toBeNull();
  });

  it('keeps one package per plan regardless of offering order', () => {
    const packages = [
      { identifier: 'custom_annual', productId: 'datalyst_pro_annual' },
      { identifier: '$rc_monthly', productId: 'store_monthly' },
      { identifier: 'duplicate', productId: 'datalyst_pro_annual' },
      { identifier: '$rc_lifetime', productId: 'store_lifetime' },
    ];
    const mapped = plansByPackage(packages);
    expect(mapped.monthly?.productId).toBe('store_monthly');
    expect(mapped.annual?.productId).toBe('datalyst_pro_annual');
    expect(mapped.lifetime?.productId).toBe('store_lifetime');
  });
});

describe('billing helpers', () => {
  it('formats USD list prices and parses trial durations', () => {
    expect(formatUsd(7.99)).toBe('$7.99');
    expect(formatUsd(199.99)).toBe('$199.99');
    expect(trialDaysFromIso('P7D')).toBe(7);
    expect(trialDaysFromIso('P1W')).toBe(7);
    expect(trialDaysFromIso('P1M')).toBeNull();
    expect(getPlan('annual').productId).toBe('datalyst_pro_annual');
  });

  it('trusts the live package trial over the plan default', () => {
    const annual = getPlan('annual');
    expect(effectiveTrialDays(annual, null)).toBe(7);
    expect(effectiveTrialDays(annual, { trialDays: 7 })).toBe(7);
    expect(effectiveTrialDays(annual, { trialDays: null })).toBeNull();
    expect(effectiveTrialDays(annual, { trialDays: 14 })).toBe(14);
  });

  it('enforces free caps only for non-Pro accounts', () => {
    expect(isFreeCapReached(false, 3, FREE_CAPS.trackers)).toBe(true);
    expect(isFreeCapReached(false, 2, FREE_CAPS.trackers)).toBe(false);
    expect(isFreeCapReached(true, 10, FREE_CAPS.trackers)).toBe(false);
    expect(isFreeCapReached(false, 1, FREE_CAPS.activeExperiments)).toBe(true);
  });

  it('reads RevenueCat keys from public env vars and fails closed when missing', () => {
    vi.stubEnv('NEXT_PUBLIC_REVENUECAT_IOS_API_KEY', ' ios-key ');
    vi.stubEnv('NEXT_PUBLIC_REVENUECAT_ANDROID_API_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_REVENUECAT_WEB_API_KEY', 'web-key');
    vi.stubEnv('NEXT_PUBLIC_REVENUECAT_ENTITLEMENT_ID', '');
    expect(revenueCatApiKey('ios')).toBe('ios-key');
    expect(revenueCatApiKey('android')).toBeNull();
    expect(revenueCatApiKey('web')).toBe('web-key');
    expect(revenueCatEntitlementId()).toBe('pro');
  });
});
