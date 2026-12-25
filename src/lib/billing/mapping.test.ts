import { describe, expect, it } from 'vitest';
import { mapCustomerInfo, mapNativePackage, mapWebPackage } from './mapping';

describe('RevenueCat adapter mapping', () => {
  it('reads the configured entitlement from native and web customer info', () => {
    expect(mapCustomerInfo({ entitlements: { active: { pro: { id: 'pro' } } }, managementURL: 'https://manage' }, 'pro'))
      .toEqual({ isPro: true, managementURL: 'https://manage' });
    expect(mapCustomerInfo({ entitlements: { active: {} } }, 'pro')).toEqual({ isPro: false, managementURL: null });
  });

  it('maps native packages, trial days and product plan IDs', () => {
    const mapped = mapNativePackage({
      identifier: '$rc_annual',
      product: {
        identifier: 'datalyst_pro_annual',
        title: 'Pro Annual',
        price: 39.99,
        priceString: '$39.99',
        currencyCode: 'USD',
        introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 },
      },
    });
    expect(mapped).toMatchObject({
      identifier: '$rc_annual',
      productId: 'datalyst_pro_annual',
      planId: 'annual',
      price: 39.99,
      priceString: '$39.99',
      currencyCode: 'USD',
      trialDays: 7,
    });
    const noTrial = mapNativePackage({
      identifier: '$rc_monthly',
      product: { identifier: 'datalyst_pro_monthly', title: 'Pro Monthly', price: 7.99, priceString: '$7.99', currencyCode: 'USD', introPrice: null },
    });
    expect(noTrial).toMatchObject({ planId: 'monthly', trialDays: null });
    const paidIntro = mapNativePackage({
      identifier: '$rc_annual',
      product: {
        identifier: 'datalyst_pro_annual',
        title: 'Pro Annual',
        price: 39.99,
        priceString: '$39.99',
        currencyCode: 'USD',
        introPrice: { price: 9.99, periodUnit: 'DAY', periodNumberOfUnits: 7 },
      },
    });
    expect(paidIntro.trialDays).toBeNull();
  });

  it('maps web packages, micro-unit prices and trial days', () => {
    const mapped = mapWebPackage({
      identifier: '$rc_annual',
      product: {
        identifier: 'datalyst_pro_annual',
        title: 'Pro Annual',
        price: { amountMicros: 39_990_000, formattedPrice: '$39.99', currency: 'USD' },
        freeTrialPhase: { periodDuration: 'P7D' },
      },
    });
    expect(mapped).toMatchObject({
      planId: 'annual',
      price: 39.99,
      priceString: '$39.99',
      currencyCode: 'USD',
      trialDays: 7,
    });
    const noTrial = mapWebPackage({
      identifier: '$rc_lifetime',
      product: {
        identifier: 'datalyst_founder_lifetime',
        title: 'Founder Lifetime',
        price: { amountMicros: 199_990_000, formattedPrice: '$199.99', currency: 'USD' },
        freeTrialPhase: null,
      },
    });
    expect(noTrial).toMatchObject({ planId: 'lifetime', trialDays: null, price: 199.99 });
  });
});
