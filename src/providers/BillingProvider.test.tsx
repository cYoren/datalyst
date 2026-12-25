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
});
