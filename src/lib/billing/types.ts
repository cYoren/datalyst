import type { PlanId, BillingPlatform } from './plans';

/** Normalized package shape shared by the native and web RevenueCat adapters. */
export interface BillingPackage {
  identifier: string;
  productId: string;
  planId: PlanId | null;
  title: string;
  price: number;
  priceString: string;
  currencyCode: string;
  trialDays: number | null;
  /** Original SDK package object, passed back to the adapter on purchase. */
  raw: unknown;
}

export interface BillingCustomer {
  isPro: boolean;
  managementURL: string | null;
}

export interface BillingAdapter {
  configure(): Promise<void>;
  identify(userId: string): Promise<BillingCustomer>;
  logOut(): Promise<void>;
  getCustomerInfo(): Promise<BillingCustomer>;
  getOfferings(): Promise<BillingPackage[]>;
  purchase(pkg: BillingPackage): Promise<BillingCustomer>;
  restore(): Promise<BillingCustomer>;
}

export interface BillingPurchaseResult {
  ok: boolean;
  cancelled?: boolean;
  isPro?: boolean;
  error?: string;
}

export type BillingStatus = 'loading' | 'ready' | 'unconfigured' | 'error';

export interface BillingContextValue {
  status: BillingStatus;
  configured: boolean;
  platform: BillingPlatform;
  isPro: boolean;
  packages: BillingPackage[];
  error: string | null;
  purchasingPackageId: string | null;
  restoring: boolean;
  purchase: (pkg: BillingPackage) => Promise<BillingPurchaseResult>;
  restore: () => Promise<BillingPurchaseResult>;
  refresh: () => Promise<void>;
}
