import { planForPackage } from './plans';
import type { BillingCustomer, BillingPackage } from './types';

export function mapCustomerInfo(
  customerInfo: { entitlements: { active: Record<string, unknown> }; managementURL?: string | null },
  entitlementId: string,
): BillingCustomer {
  return {
    isPro: Boolean(customerInfo.entitlements.active[entitlementId]),
    managementURL: customerInfo.managementURL ?? null,
  };
}

/** Map a native RevenueCat package to the shared package shape. */
export function mapNativePackage(pkg: {
  identifier: string;
  product: {
    identifier: string;
    title: string;
    price: number;
    priceString: string;
    currencyCode: string;
    introPrice: { price: number; periodUnit: string; periodNumberOfUnits: number } | null;
  };
}): BillingPackage {
  const plan = planForPackage({ productId: pkg.product.identifier, identifier: pkg.identifier });
  const intro = pkg.product.introPrice;
  let trialDays: number | null = null;
  // Only a zero-price introductory period is a free trial; paid intro discounts are not.
  if (intro && intro.price === 0) {
    const unit = intro.periodUnit.toUpperCase();
    const units = intro.periodNumberOfUnits;
    trialDays = unit === 'DAY' ? units : unit === 'WEEK' ? units * 7 : unit === 'MONTH' ? units * 30 : null;
  }
  return {
    identifier: pkg.identifier,
    productId: pkg.product.identifier,
    planId: plan?.id ?? null,
    title: pkg.product.title || plan?.id || pkg.identifier,
    price: pkg.product.price,
    priceString: pkg.product.priceString,
    currencyCode: pkg.product.currencyCode,
    trialDays,
    raw: pkg,
  };
}

/** Map a web RevenueCat package to the shared package shape. */
export function mapWebPackage(pkg: {
  identifier: string;
  product: {
    identifier: string;
    title: string;
    price: { amountMicros: number; formattedPrice: string; currency: string };
    freeTrialPhase: { periodDuration: string | null } | null;
  };
}): BillingPackage {
  const plan = planForPackage({ productId: pkg.product.identifier, identifier: pkg.identifier });
  const duration = pkg.product.freeTrialPhase?.periodDuration ?? null;
  let trialDays: number | null = null;
  if (duration) {
    const match = /^P(?:(\d+)W)?(?:(\d+)D)?$/i.exec(duration);
    if (match) {
      const weeks = Number(match[1] ?? 0);
      const days = Number(match[2] ?? 0);
      trialDays = weeks * 7 + days || null;
    }
  }
  return {
    identifier: pkg.identifier,
    productId: pkg.product.identifier,
    planId: plan?.id ?? null,
    title: pkg.product.title || plan?.id || pkg.identifier,
    price: pkg.product.price.amountMicros / 1_000_000,
    priceString: pkg.product.price.formattedPrice,
    currencyCode: pkg.product.price.currency,
    trialDays,
    raw: pkg,
  };
}
