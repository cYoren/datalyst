import {
  planForPackage,
  revenueCatApiKey,
  revenueCatEntitlementId,
  revenueCatOfferingId,
} from './plans';
import type { BillingAdapter, BillingCustomer, BillingPackage } from './types';

type WebPurchasesModule = typeof import('@revenuecat/purchases-js');

async function loadPurchases(): Promise<WebPurchasesModule> {
  return import('@revenuecat/purchases-js');
}

/** RevenueCat Web Billing identifies the customer by the app user ID. */
export function createWebBillingAdapter(appUserID: string): BillingAdapter | null {
  const apiKey = revenueCatApiKey('web');
  if (!apiKey || !appUserID) return null;
  let sdk: WebPurchasesModule | null = null;
  let instance: ReturnType<WebPurchasesModule['Purchases']['configure']> | null = null;

  function configured(): { purchases: NonNullable<typeof instance> } {
    if (!instance || !sdk) throw new Error('Billing is not configured');
    return { purchases: instance };
  }

  function mapCustomer(customerInfo: {
    entitlements: { active: Record<string, unknown> };
    managementURL?: string | null;
  }): BillingCustomer {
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

  return {
    async configure() {
      sdk = await loadPurchases();
      instance = sdk.Purchases.configure({ apiKey, appUserId: appUserID });
    },
    async getCustomerInfo() {
      const { purchases } = configured();
      return mapCustomer(await purchases.getCustomerInfo());
    },
    async getOfferings() {
      const { purchases } = configured();
      const offerings = await purchases.getOfferings();
      const offering = offerings.all[revenueCatOfferingId()] ?? offerings.current;
      if (!offering) return [];
      return offering.availablePackages.map(mapPackage);
    },
    async purchase(pkg) {
      const { purchases } = configured();
      const result = await purchases.purchase({ rcPackage: pkg.raw as never });
      return mapCustomer(result.customerInfo);
    },
    async restore() {
      // Web Billing is tied to the signed-in app user ID, so refreshing customer info is the restore.
      const { purchases } = configured();
      return mapCustomer(await purchases.getCustomerInfo());
    },
  };
}
