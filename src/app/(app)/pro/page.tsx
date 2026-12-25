'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useBilling } from '@/providers/BillingProvider';
import {
  DEFAULT_PRO_PLAN_ID,
  PRO_PLANS,
  effectiveTrialDays,
  formatUsd,
  getPlan,
  plansByPackage,
  type PlanId,
} from '@/lib/billing/plans';
import { useI18n, useT } from '@/i18n/client';

export default function ProPage() {
  const t = useT();
  const { locale } = useI18n();
  const {
    status,
    platform,
    isPro,
    packages,
    error,
    purchasingPackageId,
    restoring,
    purchase,
    restore,
    refresh,
  } = useBilling();
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>(DEFAULT_PRO_PLAN_ID);
  const [message, setMessage] = useState('');

  const byPlan = plansByPackage(packages);
  const selectedPlan = getPlan(selectedPlanId);
  const selectedPackage = byPlan[selectedPlanId] ?? null;
  const selectedTrialDays = effectiveTrialDays(selectedPlan, selectedPackage);

  const formatAmount = (amount: number, currency = 'USD') => {
    try {
      return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
    } catch {
      return formatUsd(amount);
    }
  };

  const handlePurchase = async () => {
    if (!selectedPackage) return;
    setMessage('');
    const result = await purchase(selectedPackage);
    if (result.ok) setMessage(result.isPro ? t('pro.restoredPro') : t('pro.purchasePending'));
    else if (result.cancelled) setMessage(t('pro.cancelled'));
    else setMessage(t('pro.purchaseError'));
  };

  const handleRestore = async () => {
    setMessage('');
    const result = await restore();
    if (!result.ok) setMessage(t('pro.restoreError'));
    else if (result.isPro) setMessage(t('pro.restoredPro'));
    else setMessage(platform === 'web' ? t('pro.restoredWebNone') : t('pro.restoredNone'));
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-20">
      <header className="space-y-2 text-center">
        <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-card)] bg-[var(--color-accent-light)] text-[var(--color-accent)]">
          <Sparkles className="h-5 w-5" aria-hidden />
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--text-primary)]">{t('pro.title')}</h1>
        <p className="mx-auto max-w-xl text-sm text-[var(--text-secondary)]">{t('pro.subtitle')}</p>
        <p className="mx-auto max-w-xl text-xs text-[var(--text-tertiary)]">{t('pro.freeCaps')}</p>
      </header>

      {isPro && (
        <Card className="border border-[var(--color-accent)]/40 bg-[var(--color-accent-light)] p-4 text-center">
          <p className="font-semibold text-[var(--text-primary)]">{t('pro.isPro.title')}</p>
          <p className="text-sm text-[var(--text-secondary)]">{t('pro.isPro.body')}</p>
        </Card>
      )}

      {status === 'loading' && (
        <p className="text-center text-sm text-[var(--text-secondary)]" role="status">{t('pro.loading')}</p>
      )}

      {status === 'unconfigured' && (
        <Card className="border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-4 text-center">
          <p className="font-semibold text-[var(--text-primary)]">{t('pro.unconfigured.title')}</p>
          <p className="text-sm text-[var(--text-secondary)]">{t('pro.unconfigured.body')}</p>
        </Card>
      )}

      {status === 'error' && (
        <Card className="border border-[var(--color-coral)]/40 bg-[var(--color-bg-subtle)] p-4 text-center">
          <p className="font-semibold text-[var(--text-primary)]">{t('pro.error.title')}</p>
          <p className="text-sm text-[var(--text-secondary)]">{t('pro.error.body')}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void refresh()}>{t('pro.retry')}</Button>
        </Card>
      )}

      <section className="grid gap-4 sm:grid-cols-3" aria-label={t('pro.title')}>
        {PRO_PLANS.map((plan) => {
          const pkg = byPlan[plan.id] ?? null;
          const selected = plan.id === selectedPlanId;
          const price = pkg ? pkg.priceString : formatUsd(plan.priceUsd);
          const currency = pkg?.currencyCode ?? 'USD';
          const amount = pkg ? pkg.price : plan.priceUsd;
          const trialDays = effectiveTrialDays(plan, pkg);
          const unavailable = status !== 'ready' || !pkg;
          return (
            <Card
              key={plan.id}
              className={`relative flex flex-col gap-4 p-5 text-left transition-colors ${selected ? 'border-2 border-[var(--color-accent)]' : 'border border-[var(--color-border)]'}`}
            >
              {plan.id === 'annual' && (
                <span className="absolute -top-2.5 right-4 rounded-full bg-[var(--color-accent)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-on-accent)]">
                  {t('pro.preferred')}
                </span>
              )}
              <button
                type="button"
                className="flex flex-1 flex-col gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
                aria-pressed={selected}
                aria-label={t('pro.plan.aria', { plan: t(`pro.plan.${plan.id}.name`) })}
                onClick={() => setSelectedPlanId(plan.id)}
              >
                <span className="text-sm font-semibold text-[var(--text-primary)]">{t(`pro.plan.${plan.id}.name`)}</span>
                <span className="font-display text-2xl font-semibold tabular-nums text-[var(--text-primary)]">{price}</span>
                <span className="text-xs text-[var(--text-secondary)]">{t(`pro.plan.${plan.id}.period`)}</span>
                {plan.id === 'annual' && (
                  <>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {t('pro.plan.annual.monthly', { price: formatAmount(amount / 12, currency) })}
                    </span>
                    <span className="w-fit rounded-full bg-[var(--color-accent-light)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
                      {t('pro.plan.annual.save')}
                    </span>
                  </>
                )}
                {trialDays ? (
                  <span className="w-fit rounded-full bg-[var(--color-teal)]/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--color-teal)]">
                    {t('pro.trial', { days: trialDays })}
                  </span>
                ) : null}
                {plan.id === 'lifetime' && (
                  <span className="text-xs text-[var(--text-secondary)]">{t('pro.plan.lifetime.note')}</span>
                )}
              </button>
              <p className="text-xs text-[var(--text-tertiary)]">
                {t(`pro.plan.${plan.id}.renewal`)}
                {plan.id === 'annual' && trialDays ? ` ${t('pro.plan.annual.trialNote', { days: trialDays, price })}` : ''}
              </p>
              {selected && (
                <span className="flex items-center gap-1 text-xs font-medium text-[var(--color-accent)]">
                  <Check className="h-3.5 w-3.5" aria-hidden /> {t('pro.selected')}
                </span>
              )}
              {unavailable && status === 'ready' && (
                <span className="text-xs text-[var(--text-tertiary)]">{t('pro.error.body')}</span>
              )}
            </Card>
          );
        })}
      </section>

      <div className="space-y-3">
        <Button
          className="w-full"
          size="lg"
          disabled={!selectedPackage || purchasingPackageId !== null || restoring}
          isLoading={purchasingPackageId === selectedPackage?.identifier}
          onClick={() => void handlePurchase()}
        >
          {purchasingPackageId
            ? t('pro.cta.busy')
            : selectedPlan.id === 'annual' && selectedTrialDays
              ? t('pro.cta.annual', { days: selectedTrialDays })
              : selectedPlan.id === 'annual'
                ? t('pro.cta.annualNoTrial')
                : t(`pro.cta.${selectedPlan.id}`)}
        </Button>
        {message && <p role="status" className="text-center text-sm text-[var(--text-secondary)]">{message}</p>}
        {error && !message && (
          <p role="status" className="text-center text-sm text-[var(--color-coral)]">{t('pro.error.body')}</p>
        )}
      </div>

      <Card className="space-y-3 p-5">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Pro</h2>
        <ul className="grid gap-2 text-sm text-[var(--text-secondary)] sm:grid-cols-2">
          <li className="flex items-center gap-2"><Check className="h-4 w-4 text-[var(--color-accent)]" aria-hidden /> {t('pro.perks.trackers')}</li>
          <li className="flex items-center gap-2"><Check className="h-4 w-4 text-[var(--color-accent)]" aria-hidden /> {t('pro.perks.experiments')}</li>
          <li className="flex items-center gap-2"><Check className="h-4 w-4 text-[var(--color-accent)]" aria-hidden /> {t('pro.perks.ai')}</li>
          <li className="flex items-center gap-2"><Check className="h-4 w-4 text-[var(--color-accent)]" aria-hidden /> {t('pro.perks.watermark')}</li>
          <li className="flex items-center gap-2"><Check className="h-4 w-4 text-[var(--color-accent)]" aria-hidden /> {t('pro.perks.history')}</li>
        </ul>
        <p className="text-xs text-[var(--text-tertiary)]">{t('pro.lifetime.fairUse')}</p>
      </Card>

      <div className="flex flex-col items-center gap-3 text-sm">
        <Button variant="outline" disabled={restoring || status !== 'ready'} isLoading={restoring} onClick={() => void handleRestore()}>
          {restoring ? t('pro.restoring') : t('pro.restore')}
        </Button>
        {platform === 'web' && status === 'ready' && (
          <p className="max-w-md text-center text-xs text-[var(--text-tertiary)]">{t('pro.restoreWebHint')}</p>
        )}
        <p className="text-center text-xs text-[var(--text-tertiary)]">{t('pro.disclaimer')}</p>
        <div className="flex items-center gap-4 text-xs">
          <Link href="/terms" className="underline text-[var(--text-secondary)]">{t('pro.terms')}</Link>
          <Link href="/privacy" className="underline text-[var(--text-secondary)]">{t('pro.privacy')}</Link>
        </div>
      </div>
    </div>
  );
}
