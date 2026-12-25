'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { createNativeBillingAdapter } from '@/lib/billing/native';
import { createWebBillingAdapter } from '@/lib/billing/web';
import type { BillingPlatform } from '@/lib/billing/plans';
import type { BillingAdapter, BillingContextValue, BillingPackage, BillingPurchaseResult, BillingStatus } from '@/lib/billing/types';

const defaultContext: BillingContextValue = {
  status: 'unconfigured',
  configured: false,
  platform: 'web',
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

function platformFor(): BillingPlatform {
  if (!Capacitor.isNativePlatform()) return 'web';
  return Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
}

function isCancelled(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as Record<string, unknown>;
  return record.userCancelled === true
    || record.errorCode === 1
    || record.code === '1'
    || record.code === 'PURCHASE_CANCELLED_ERROR';
}

function createAdapter(platform: BillingPlatform): BillingAdapter | null {
  if (platform === 'ios' || platform === 'android') return createNativeBillingAdapter(platform);
  return createWebBillingAdapter();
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
  const [platform, setPlatform] = useState<BillingPlatform>('web');
  const [isPro, setIsPro] = useState(false);
  const [packages, setPackages] = useState<BillingPackage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [purchasingPackageId, setPurchasingPackageId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const adapterRef = useRef<BillingAdapter | null>(null);
  const identifiedUserIdRef = useRef<string | null | undefined>(null);
  const runIdRef = useRef(0);
  const identityRunIdRef = useRef(0);
  const identityChainRef = useRef<Promise<void>>(Promise.resolve());
  const userIdRef = useRef<string | null>(userId ?? null);

  useEffect(() => {
    userIdRef.current = userId ?? null;
  }, [userId]);

  const initialize = useCallback(async () => {
    const runId = ++runIdRef.current;
    const nextPlatform = platformFor();
    const adapter = createAdapter(nextPlatform);
    adapterRef.current = adapter;
    setPlatform(nextPlatform);
    if (!adapter) {
      identifiedUserIdRef.current = null;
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
      if (runId !== runIdRef.current) return;
      let customer = await adapter.getCustomerInfo();
      const currentUserId = userIdRef.current;
      if (currentUserId && currentUserId !== identifiedUserIdRef.current) {
        identifiedUserIdRef.current = undefined;
        customer = await adapter.identify(currentUserId);
        if (runId !== runIdRef.current) return;
        if (userIdRef.current === currentUserId) identifiedUserIdRef.current = currentUserId;
      }
      const loadedPackages = await adapter.getOfferings();
      if (runId !== runIdRef.current) return;
      setIsPro(customer.isPro);
      setPackages(loadedPackages);
      setStatus('ready');
    } catch (loadError) {
      if (runId !== runIdRef.current) return;
      setError(loadError instanceof Error ? loadError.message : 'load_failed');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    void (async () => {
      // Yield once so every state update lands after the effect body.
      await Promise.resolve();
      await initialize();
    })();
    return () => {
      runIdRef.current += 1;
      adapterRef.current = null;
    };
  }, [ready, initialize]);

  // Auth changes reuse the configured SDK: native logIn/logOut, web identifyUser alias.
  useEffect(() => {
    if (status !== 'ready') return;
    const adapter = adapterRef.current;
    if (!adapter) return;
    const current = userId ?? null;
    // Every change schedules reconciliation, even back to the previous user: an in-flight
    // SDK logout or identify may still change the identity after this effect returns.
    const identityRunId = ++identityRunIdRef.current;
    identityChainRef.current = identityChainRef.current.catch(() => undefined).then(async () => {
      if (identityRunId !== identityRunIdRef.current) return;
      if (identifiedUserIdRef.current === current) return;
      identifiedUserIdRef.current = undefined;
      try {
        if (!current) {
          await adapter.logOut();
          if (identityRunId !== identityRunIdRef.current || userIdRef.current !== current) return;
          identifiedUserIdRef.current = null;
          setIsPro(false);
          return;
        }
        const customer = await adapter.identify(current);
        if (identityRunId !== identityRunIdRef.current || userIdRef.current !== current) return;
        identifiedUserIdRef.current = current;
        setIsPro(customer.isPro);
      } catch (identityError) {
        if (identityRunId !== identityRunIdRef.current || userIdRef.current !== current) return;
        setError(identityError instanceof Error ? identityError.message : 'identity_failed');
      }
    });
  }, [userId, status]);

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
    if (status !== 'ready' || !adapter) {
      await initialize();
      return;
    }
    try {
      const [customer, loadedPackages] = await Promise.all([
        adapter.getCustomerInfo(),
        adapter.getOfferings(),
      ]);
      setIsPro(customer.isPro);
      setPackages(loadedPackages);
      setError(null);
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'refresh_failed');
    }
  }, [status, initialize]);

  const value = useMemo<BillingContextValue>(() => ({
    status,
    configured: status !== 'unconfigured',
    platform,
    isPro,
    packages,
    error,
    purchasingPackageId,
    restoring,
    purchase,
    restore,
    refresh,
  }), [status, platform, isPro, packages, error, purchasingPackageId, restoring, purchase, restore, refresh]);

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}
