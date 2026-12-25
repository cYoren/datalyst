'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { createNativeBillingAdapter } from '@/lib/billing/native';
import { createWebBillingAdapter } from '@/lib/billing/web';
import type { BillingAdapter, BillingContextValue, BillingPackage, BillingPurchaseResult, BillingStatus } from '@/lib/billing/types';

const GUEST_ID_KEY = 'datalyst_billing_guest_id';

const defaultContext: BillingContextValue = {
  status: 'unconfigured',
  configured: false,
  isPro: false,
  packages: [],
  error: null,
  purchasingPackageId: null,
  restoring: false,
  purchase: async () => ({ ok: false, error: 'unconfigured' }),
  restore: async () => ({ ok: false, error: 'unconfigured' }),
  refresh: async () => undefined,
};

const BillingContext = createContext<BillingContextValue>(defaultContext);

function platformFor(): 'ios' | 'android' | 'web' {
  if (!Capacitor.isNativePlatform()) return 'web';
  return Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
}

function webGuestId(): string | null {
  try {
    const existing = localStorage.getItem(GUEST_ID_KEY);
    if (existing) return existing;
    const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(GUEST_ID_KEY, id);
    return id;
  } catch {
    return null;
  }
}

function isCancelled(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as Record<string, unknown>;
  return record.userCancelled === true
    || record.errorCode === 1
    || record.code === '1'
    || record.code === 'PURCHASE_CANCELLED_ERROR';
}

function createAdapter(appUserID: string | null): BillingAdapter | null {
  const platform = platformFor();
  if (platform === 'ios' || platform === 'android') {
    return createNativeBillingAdapter(platform, appUserID);
  }
  const id = appUserID || webGuestId();
  return id ? createWebBillingAdapter(id) : null;
}

export function useBilling(): BillingContextValue {
  return useContext(BillingContext);
}

export function BillingProvider({
  userId,
  ready = true,
  children,
}: {
  userId?: string | null;
  ready?: boolean;
  children: React.ReactNode;
}) {
  const [status, setStatus] = useState<BillingStatus>('loading');
  const [isPro, setIsPro] = useState(false);
  const [packages, setPackages] = useState<BillingPackage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [purchasingPackageId, setPurchasingPackageId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const adapterRef = useRef<BillingAdapter | null>(null);

  const loadCustomer = useCallback(async (adapter: BillingAdapter) => {
    const customer = await adapter.getCustomerInfo();
    setIsPro(customer.isPro);
  }, []);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void (async () => {
      // Yield once so every state update lands after the effect body.
      await Promise.resolve();
      if (cancelled) return;
      const adapter = createAdapter(userId ?? null);
      adapterRef.current = adapter;
      if (!adapter) {
        setStatus('unconfigured');
        setIsPro(false);
        setPackages([]);
        setError(null);
        return;
      }

      setStatus('loading');
      setError(null);
      try {
        await adapter.configure();
        if (cancelled) return;
        const [customer, loadedPackages] = await Promise.all([
          adapter.getCustomerInfo(),
          adapter.getOfferings(),
        ]);
        if (cancelled) return;
        setIsPro(customer.isPro);
        setPackages(loadedPackages);
        setStatus('ready');
      } catch (loadError) {
        if (cancelled) return;
        setError(loadError instanceof Error ? loadError.message : 'load_failed');
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      adapterRef.current = null;
    };
  }, [ready, userId]);

  const purchase = useCallback(async (pkg: BillingPackage): Promise<BillingPurchaseResult> => {
    const adapter = adapterRef.current;
    if (!adapter) return { ok: false, error: 'unconfigured' };
    setPurchasingPackageId(pkg.identifier);
    setError(null);
    try {
      const customer = await adapter.purchase(pkg);
      setIsPro(customer.isPro);
      return { ok: true, isPro: customer.isPro };
    } catch (purchaseError) {
      if (isCancelled(purchaseError)) return { ok: false, cancelled: true };
      setError(purchaseError instanceof Error ? purchaseError.message : 'purchase_failed');
      return { ok: false, error: 'purchase_failed' };
    } finally {
      setPurchasingPackageId(null);
    }
  }, []);

  const restore = useCallback(async (): Promise<BillingPurchaseResult> => {
    const adapter = adapterRef.current;
    if (!adapter) return { ok: false, error: 'unconfigured' };
    setRestoring(true);
    setError(null);
    try {
      const customer = await adapter.restore();
      setIsPro(customer.isPro);
      return { ok: true, isPro: customer.isPro };
    } catch (restoreError) {
      setError(restoreError instanceof Error ? restoreError.message : 'restore_failed');
      return { ok: false, error: 'restore_failed' };
    } finally {
      setRestoring(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    const adapter = adapterRef.current;
    if (!adapter) return;
    try {
      await loadCustomer(adapter);
      setPackages(await adapter.getOfferings());
      setStatus('ready');
      setError(null);
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'refresh_failed');
    }
  }, [loadCustomer]);

  const value = useMemo<BillingContextValue>(() => ({
    status,
    configured: status !== 'unconfigured',
    isPro,
    packages,
    error,
    purchasingPackageId,
    restoring,
    purchase,
    restore,
    refresh,
  }), [status, isPro, packages, error, purchasingPackageId, restoring, purchase, restore, refresh]);

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}
