import {
  planForPackage,
  revenueCatApiKey,
  revenueCatEntitlementId,
  revenueCatOfferingId,
  type BillingPlatform,
} from './plans';
import type { BillingAdapter, BillingCustomer, BillingPackage } from './types';

type NativePlugin = typeof import('@revenuecat/purchases-capacitor').Purchases;

async function loadPlugin(): Promise<NativePlugin> {
  const { Purchases } = await import('@revenuecat/purchases-capacitor');
  return Purchases;
}

export function createNativeBillingAdapter(platform: Extract<BillingPlatform, 'ios' | 'android'>, appUserID?: string | null): BillingAdapter | null {
  const apiKey = revenueCatApiKey(platform);
  if (!apiKey) return null;
  let plugin: NativePlugin | null = null;

  async function configured(): Promise<NativePlugin> {
    if (!plugin) throw new Error('Billing is not configured');
    return plugin;
  }

  function mapCustomer(customerInfo: { entitlements: { active: Record<string, unknown> }; managementURL?: string | null }): BillingCustomer {
    const entitlementId = revenueCatEntitlementId();
    return {
      isPro: Boolean(customerInfo.entitlements.active[entitlementId]),
      managementURL: customerInfo.managementURL ?? null,
    };
  }

  function mapPackage(pkg: {
    identifier: string;
    product: {
      identifier: string;
      title: string;
      price: number;
      priceString: string;
      currencyCode: string;
      introPrice: { periodUnit: string; periodNumberOfUnits: number } | null;
    };
  }): BillingPackage {
    const plan = planForPackage({ productId: pkg.product.identifier, identifier: pkg.identifier });
    const intro = pkg.product.introPrice;
    let trialDays: number | null = null;
    if (intro) {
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

  return {
    async configure() {
      plugin = await loadPlugin();
      await plugin.configure({ apiKey, appUserID: appUserID || undefined });
    },
    async getCustomerInfo() {
      const purchases = await configured();
      const { customerInfo } = await purchases.getCustomerInfo();
      return mapCustomer(customerInfo);
    },
    async getOfferings() {
      const purchases = await configured();
      const offerings = await purchases.getOfferings();
      const offering = offerings.all[revenueCatOfferingId()] ?? offerings.current;
      if (!offering) return [];
      return offering.availablePackages.map(mapPackage);
    },
    async purchase(pkg) {
      const purchases = await configured();
      const result = await purchases.purchasePackage({ aPackage: pkg.raw as never });
      return mapCustomer(result.customerInfo);
    },
    async restore() {
      const purchases = await configured();
      const { customerInfo } = await purchases.restorePurchases();
      return mapCustomer(customerInfo);
    },
  };
}
