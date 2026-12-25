import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BillingContextValue, BillingPackage } from '@/lib/billing/types';

const billing = vi.hoisted(() => ({ useBilling: vi.fn() }));
vi.mock('@/providers/BillingProvider', () => ({ useBilling: billing.useBilling }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>{children}</a>
  ),
}));
import { I18nProvider } from '@/i18n/client';
import ProPage from './page';

const annualPackage: BillingPackage = {
  identifier: '$rc_annual',
  productId: 'datalyst_pro_annual',
  planId: 'annual',
  title: 'Pro Annual',
  price: 39.99,
  priceString: '$39.99',
  currencyCode: 'USD',
  trialDays: 7,
  raw: {},
};

function mockBilling(overrides: Partial<BillingContextValue> = {}) {
  const value: BillingContextValue = {
    status: 'ready',
    configured: true,
    platform: 'ios',
    isPro: false,
    packages: [annualPackage],
    error: null,
    purchasingPackageId: null,
    restoring: false,
    purchase: vi.fn(async () => ({ ok: true, isPro: true })),
    restore: vi.fn(async () => ({ ok: true, isPro: false })),
    refresh: vi.fn(async () => undefined),
    ...overrides,
  };
  billing.useBilling.mockReturnValue(value);
  return value;
}

function renderPage() {
  return render(<I18nProvider locale="en"><ProPage /></I18nProvider>);
}

beforeEach(() => vi.clearAllMocks());

describe('Pro page', () => {
  it('shows the live trial when the store package has one and hides it when it does not', () => {
    mockBilling();
    const { unmount } = renderPage();
    expect(screen.getByText('7-day free trial')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start 7-day free trial' })).toBeInTheDocument();
    unmount();

    mockBilling({ packages: [{ ...annualPackage, trialDays: null }] });
    renderPage();
    expect(screen.queryByText(/free trial/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subscribe annual' })).toBeInTheDocument();
  });

  it('does not promise a trial when the store package is unavailable', () => {
    mockBilling({ packages: [] });
    renderPage();
    expect(screen.queryByText(/free trial/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subscribe annual' })).toBeDisabled();
  });

  it('reports a pending purchase instead of claiming Pro is active', async () => {
    mockBilling({ purchase: vi.fn(async () => ({ ok: true, isPro: false })) });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Start 7-day free trial' }));
    expect(await screen.findByText(/Pro is not active yet/i)).toBeInTheDocument();
  });

  it('gives web-specific restore guidance when no entitlement is found', async () => {
    mockBilling({ platform: 'web' });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Restore purchases' }));
    expect(await screen.findByText(/App Store and Google Play purchases are restored inside the mobile app/i)).toBeInTheDocument();
  });

  it('keeps the enforced Pro perks in the offer', () => {
    mockBilling();
    renderPage();
    expect(screen.getByText('Unlimited trackers')).toBeInTheDocument();
    expect(screen.getByText('Unlimited Lab experiments')).toBeInTheDocument();
    expect(screen.getByText('No share watermark')).toBeInTheDocument();
    expect(screen.getByText('AI explanations with fair use')).toBeInTheDocument();
  });
});
