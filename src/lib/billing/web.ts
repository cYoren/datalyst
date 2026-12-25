import {
  revenueCatApiKey,
  revenueCatEntitlementId,
  revenueCatOfferingId,
} from './plans';
import { mapCustomerInfo, mapWebPackage } from './mapping';
import type { BillingAdapter } from './types';

type WebPurchasesModule = typeof import('@revenuecat/purchases-js');

const GUEST_ID_KEY = 'datalyst_billing_guest_id';

async function loadPurchases(): Promise<WebPurchasesModule> {
  return import('@revenuecat/purchases-js');
}

function guestAppUserId(): string | null {
  try {
    const existing = localStorage.getItem(GUEST_ID_KEY);
    if (existing) return existing;
    const raw = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : `guest${Date.now()}${Math.random().toString(36).slice(2)}`;
    const id = `$RCAnonymousID:${raw}`;
    localStorage.setItem(GUEST_ID_KEY, id);
    return id;
  } catch {
    return null;
  }
}

/** RevenueCat Web Billing identifies the customer by the app user ID. */
export function createWebBillingAdapter(): BillingAdapter | null {
  const apiKey = revenueCatApiKey('web');
  const guestId = guestAppUserId();
  if (!apiKey || !guestId) return null;
  let sdk: WebPurchasesModule | null = null;
  let instance: ReturnType<WebPurchasesModule['Purchases']['configure']> | null = null;

  function configured(): { purchases: NonNullable<typeof instance> } {
    if (!instance || !sdk) throw new Error('Billing is not configured');
    return { purchases: instance };
  }

  return {
    async configure() {
      sdk = await loadPurchases();
      instance = sdk.Purchases.configure({ apiKey, appUserId: guestId });
    },
    async identify(userId) {
      const { purchases } = configured();
      const result = await purchases.identifyUser(userId);
      return mapCustomerInfo(result.customerInfo, revenueCatEntitlementId());
    },
    async logOut() {
      const { purchases } = configured();
      const sdkModule = sdk;
      if (!sdkModule) return;
      const nextGuest = sdkModule.Purchases.generateRevenueCatAnonymousAppUserId();
      await purchases.changeUser(nextGuest);
      try { localStorage.setItem(GUEST_ID_KEY, nextGuest); } catch { /* storage unavailable */ }
    },
    async getCustomerInfo() {
      const { purchases } = configured();
      return mapCustomerInfo(await purchases.getCustomerInfo(), revenueCatEntitlementId());
    },
    async getOfferings() {
      const { purchases } = configured();
      const offerings = await purchases.getOfferings();
      const offering = offerings.all[revenueCatOfferingId()] ?? offerings.current;
      if (!offering) return [];
      return offering.availablePackages.map(mapWebPackage);
    },
    async purchase(pkg) {
      const { purchases } = configured();
      const result = await purchases.purchase({ rcPackage: pkg.raw as never });
      return mapCustomerInfo(result.customerInfo, revenueCatEntitlementId());
    },
    async restore() {
      // Web Billing is tied to the signed-in app user ID, so refreshing customer info is the restore.
      const { purchases } = configured();
      return mapCustomerInfo(await purchases.getCustomerInfo(), revenueCatEntitlementId());
    },
  };
}
