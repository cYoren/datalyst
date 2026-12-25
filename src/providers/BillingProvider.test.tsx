import React, { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BillingAdapter, BillingPackage, BillingPurchaseResult } from '@/lib/billing/types';

const mocks = vi.hoisted(() => ({
  createWebAdapter: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }));
vi.mock('@/lib/billing/web', () => ({ createWebBillingAdapter: mocks.createWebAdapter }));

import { BillingProvider, useBilling } from './BillingProvider';

const pkg: BillingPackage = {
  identifier: '$rc_annual',
  productId: 'datalyst_pro_annual',
  planId: 'annual',
  title: 'Pro Annual',
  price: 39.99,
  priceString: '$39.99',
  currencyCode: 'USD',
  trialDays: 7,
  raw: { id: 'raw' },
};

function Probe() {
  const billing = useBilling();
  const [result, setResult] = useState<BillingPurchaseResult | null>(null);
  return (
    <div>
      <span data-testid="status">{billing.status}</span>
      <span data-testid="pro">{billing.isPro ? 'pro' : 'free'}</span>
      <span data-testid="error">{billing.error ?? 'none'}</span>
      <span data-testid="pending">{billing.purchasingPackageId ?? 'none'}</span>
      <span data-testid="result">{result ? `${result.ok}:${Boolean(result.cancelled)}` : 'none'}</span>
      <button type="button" onClick={async () => setResult(await billing.purchase(pkg))}>buy</button>
      <button type="button" onClick={() => void billing.refresh()}>refresh</button>
    </div>
  );
}

let adapter: BillingAdapter;

beforeEach(() => {
  vi.clearAllMocks();
  adapter = {
    configure: vi.fn(async () => undefined),
    identify: vi.fn(async () => ({ isPro: false, managementURL: null })),
    logOut: vi.fn(async () => undefined),
    getCustomerInfo: vi.fn(async () => ({ isPro: false, managementURL: null })),
    getOfferings: vi.fn(async () => []),
    purchase: vi.fn(async () => ({ isPro: true, managementURL: null })),
    restore: vi.fn(async () => ({ isPro: false, managementURL: null })),
  };
  mocks.createWebAdapter.mockReturnValue(adapter);
});

describe('BillingProvider', () => {
  it('keeps the purchase pending state clean and reports cancellation without an error', async () => {
    vi.mocked(adapter.purchase).mockRejectedValueOnce({ userCancelled: true });
    render(<BillingProvider userId="user-1"><Probe /></BillingProvider>);
    expect(await screen.findByText('ready')).toBeInTheDocument();
    expect(adapter.identify).toHaveBeenCalledWith('user-1');

    fireEvent.click(screen.getByRole('button', { name: 'buy' }));
    await waitFor(() => expect(screen.getByTestId('result')).toHaveTextContent('false:true'));
    expect(screen.getByTestId('error')).toHaveTextContent('none');
    expect(screen.getByTestId('pending')).toHaveTextContent('none');
    expect(screen.getByTestId('pro')).toHaveTextContent('free');
  });

  it('updates entitlement state after a successful purchase', async () => {
    render(<BillingProvider userId="user-1"><Probe /></BillingProvider>);
    await screen.findByText('ready');
    fireEvent.click(screen.getByRole('button', { name: 'buy' }));
    await waitFor(() => expect(screen.getByTestId('result')).toHaveTextContent('true:false'));
    expect(screen.getByTestId('pro')).toHaveTextContent('pro');
  });

  it('retries configure after a failed initialization', async () => {
    vi.mocked(adapter.configure).mockRejectedValueOnce(new Error('offline'));
    render(<BillingProvider userId="user-1"><Probe /></BillingProvider>);
    expect(await screen.findByText('error')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'refresh' }));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));
    expect(adapter.configure).toHaveBeenCalledTimes(2);
  });

  it('hands off identity changes through identify and logOut instead of reconfiguring', async () => {
    const { rerender } = render(<BillingProvider userId={null}><Probe /></BillingProvider>);
    await screen.findByText('ready');
    expect(adapter.configure).toHaveBeenCalledTimes(1);

    rerender(<BillingProvider userId="user-2"><Probe /></BillingProvider>);
    await waitFor(() => expect(adapter.identify).toHaveBeenCalledWith('user-2'));
    expect(adapter.configure).toHaveBeenCalledTimes(1);

    rerender(<BillingProvider userId={null}><Probe /></BillingProvider>);
    await waitFor(() => expect(adapter.logOut).toHaveBeenCalled());
    expect(adapter.configure).toHaveBeenCalledTimes(1);
  });

  it('re-identifies after refresh following a load error', async () => {
    vi.mocked(adapter.identify).mockResolvedValue({ isPro: true, managementURL: null });
    vi.mocked(adapter.getOfferings).mockRejectedValueOnce(new Error('offline'));
    render(<BillingProvider userId="user-1"><Probe /></BillingProvider>);
    expect(await screen.findByText('error')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'refresh' }));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));
    expect(screen.getByTestId('pro')).toHaveTextContent('pro');
    expect(adapter.identify).toHaveBeenCalledTimes(2);
  });

  it('reconciles returning to the same user after an in-flight logout', async () => {
    const order: string[] = [];
    let releaseLogout: () => void = () => undefined;
    let releaseIdentify: (value: { isPro: boolean; managementURL: null }) => void = () => undefined;
    vi.mocked(adapter.logOut).mockImplementationOnce(async () => {
      order.push('logout-start');
      await new Promise<void>((resolve) => { releaseLogout = resolve; });
      order.push('logout-end');
    });
    vi.mocked(adapter.identify)
      .mockResolvedValueOnce({ isPro: true, managementURL: null })
      .mockImplementationOnce(async () => {
        order.push('identify-start');
        return new Promise<{ isPro: boolean; managementURL: null }>((resolve) => { releaseIdentify = resolve; });
      });

    const { rerender } = render(<BillingProvider userId="user-1"><Probe /></BillingProvider>);
    await screen.findByText('ready');
    expect(screen.getByTestId('pro')).toHaveTextContent('pro');

    rerender(<BillingProvider userId={null}><Probe /></BillingProvider>);
    await waitFor(() => expect(adapter.logOut).toHaveBeenCalled());
    rerender(<BillingProvider userId="user-1"><Probe /></BillingProvider>);
    releaseLogout();
    await waitFor(() => expect(order).toContain('identify-start'));
    expect(screen.getByTestId('pro')).toHaveTextContent('pro');
    releaseIdentify({ isPro: true, managementURL: null });
    await waitFor(() => expect(screen.getByTestId('pro')).toHaveTextContent('pro'));
    expect(order).toEqual(['logout-start', 'logout-end', 'identify-start']);
    expect(adapter.identify).toHaveBeenCalledTimes(2);
  });

  it('serializes rapid auth changes and ignores a stale logout result', async () => {
    vi.mocked(adapter.identify).mockResolvedValueOnce({ isPro: true, managementURL: null });
    const order: string[] = [];
    let releaseLogout: () => void = () => undefined;
    let releaseIdentify: (value: { isPro: boolean; managementURL: null }) => void = () => undefined;
    vi.mocked(adapter.logOut).mockImplementationOnce(async () => {
      order.push('logout-start');
      await new Promise<void>((resolve) => { releaseLogout = resolve; });
      order.push('logout-end');
    });
    vi.mocked(adapter.identify).mockImplementationOnce(async () => {
      order.push('identify-start');
      return new Promise<{ isPro: boolean; managementURL: null }>((resolve) => { releaseIdentify = resolve; });
    });

    const { rerender } = render(<BillingProvider userId="user-1"><Probe /></BillingProvider>);
    await screen.findByText('ready');
    expect(screen.getByTestId('pro')).toHaveTextContent('pro');

    rerender(<BillingProvider userId={null}><Probe /></BillingProvider>);
    await waitFor(() => expect(adapter.logOut).toHaveBeenCalled());
    rerender(<BillingProvider userId="user-2"><Probe /></BillingProvider>);
    releaseLogout();
    await waitFor(() => expect(order).toContain('logout-end'));
    await waitFor(() => expect(order).toContain('identify-start'));
    // The stale logout must not clear the current user's Pro state while identify is pending.
    expect(screen.getByTestId('pro')).toHaveTextContent('pro');
    releaseIdentify({ isPro: false, managementURL: null });
    await waitFor(() => expect(screen.getByTestId('pro')).toHaveTextContent('free'));
    expect(order).toEqual(['logout-start', 'logout-end', 'identify-start']);
  });
});
