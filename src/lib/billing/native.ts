import {
  revenueCatApiKey,
  revenueCatEntitlementId,
  revenueCatOfferingId,
  type BillingPlatform,
} from './plans';
import { mapCustomerInfo, mapNativePackage } from './mapping';
import type { BillingAdapter } from './types';

type NativePlugin = typeof import('@revenuecat/purchases-capacitor').Purchases;

async function loadPlugin(): Promise<NativePlugin> {
  const { Purchases } = await import('@revenuecat/purchases-capacitor');
  return Purchases;
}

export function createNativeBillingAdapter(platform: Extract<BillingPlatform, 'ios' | 'android'>): BillingAdapter | null {
  const apiKey = revenueCatApiKey(platform);
  if (!apiKey) return null;
  let plugin: NativePlugin | null = null;

  async function configured(): Promise<NativePlugin> {
    if (!plugin) throw new Error('Billing is not configured');
    return plugin;
  }

  return {
    async configure() {
      plugin = await loadPlugin();
      // Configure once anonymously. Auth identity changes use logIn/logOut below.
      await plugin.configure({ apiKey });
    },
    async identify(userId) {
      const purchases = await configured();
      const { customerInfo } = await purchases.logIn({ appUserID: userId });
      return mapCustomerInfo(customerInfo, revenueCatEntitlementId());
    },
    async logOut() {
      const purchases = await configured();
      await purchases.logOut();
    },
    async getCustomerInfo() {
      const purchases = await configured();
      const { customerInfo } = await purchases.getCustomerInfo();
      return mapCustomerInfo(customerInfo, revenueCatEntitlementId());
    },
    async getOfferings() {
      const purchases = await configured();
      const offerings = await purchases.getOfferings();
      const offering = offerings.all[revenueCatOfferingId()] ?? offerings.current;
      if (!offering) return [];
      return offering.availablePackages.map(mapNativePackage);
    },
    async purchase(pkg) {
      const purchases = await configured();
      const result = await purchases.purchasePackage({ aPackage: pkg.raw as never });
      return mapCustomerInfo(result.customerInfo, revenueCatEntitlementId());
    },
    async restore() {
      const purchases = await configured();
      const { customerInfo } = await purchases.restorePurchases();
      return mapCustomerInfo(customerInfo, revenueCatEntitlementId());
    },
  };
}
