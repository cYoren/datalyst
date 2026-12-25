'use client';

import { useEffect, useState } from 'react';
import { CLOUD_URL, SELF_HOSTED } from '@/lib/self-hosted';
import Link from 'next/link';
import { useT } from '@/i18n/client';
import { useBilling } from '@/providers/BillingProvider';
import { shouldOfferAiPro } from '@/lib/paywall';

type Result = {
  findings: { evidence: { id: number; variable1: { habit: string }; variable2: { habit: string }; coefficient: number; pValue: number; n: number }; interpretation?: 'association' | 'replication' | 'confounding'; explanation: string }[];
  nextExperiment: { directions: { independentId: string; dependentId: string; change: string; measure: string; power: { requiredDays: number } | null }[]; note: string } | null;
  limitations: string;
};

export function AiInsightsPanel({ settings = false }: { settings?: boolean }) {
  const t = useT();
  const { isPro, status: billingStatus } = useBilling();
  const [offerPro, setOfferPro] = useState(false);
  const [consent, setConsent] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [provider, setProvider] = useState<{ name: string | null; privacyUrl: string | null }>({ name: null, privacyUrl: null });
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    let active = true;
    fetch('/api/insights/ai/consent').then(r => r.ok ? r.json() : Promise.reject()).then(data => {
      if (active) { setConsent(data.consent); setConfigured(data.configured); setProvider({ name: data.provider, privacyUrl: data.privacyUrl }); setLoaded(true); }
    }).catch(() => { if (active) setMessage(t('lab.ai.prefsUnavailable')); });
    return () => { active = false; };
  }, [t]);
  async function changeConsent(value: boolean) {
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/insights/ai/consent', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ consent: value }) });
      if (!response.ok) throw new Error();
      setConsent(value); setResult(null);
      setMessage(value ? t('lab.ai.enabled') : t('lab.ai.disabled'));
    } catch { setMessage(t('lab.ai.updateError')); }
    finally { setBusy(false); }
  }
  async function generate() {
    setBusy(true); setMessage(''); setResult(null); setOfferPro(false);
    try {
      const response = await fetch('/api/insights/ai', { method: 'POST' });
      const data = await response.json();
      if (data.state === 'ready' && response.ok) setResult(data.result);
      else {
        setMessage(({ insufficient_evidence: t('lab.ai.insufficientEvidence'), budget_exceeded: t('lab.ai.budgetExceeded'), rate_limited: t('lab.ai.rateLimited'), consent_required: t('lab.ai.consentRequired'), disabled: t('lab.ai.disabledDeployment'), unavailable: t('lab.ai.unavailableService') } as Record<string, string>)[data.state] ?? t('lab.ai.unavailableGeneric'));
        setOfferPro(billingStatus === 'ready' && shouldOfferAiPro(data.state, isPro));
      }
    } catch { setMessage(t('lab.ai.loadError')); }
    finally { setBusy(false); }
  }
  return <section aria-label={t('lab.ai.title')} className="rounded-2xl bg-[var(--color-bg-card)] p-5 space-y-4">
    <h2 className="text-lg font-semibold">{t('lab.ai.title')}</h2>
    {settings ? <>
      <p className="text-sm text-[var(--text-secondary)]">{t('lab.ai.optInProvider')} {provider.name ? <>{t('lab.ai.providerNamed')} <strong>{provider.name}</strong></> : t('lab.ai.configuredProvider')}: {t('lab.ai.packetContents')}</p>
      {provider.privacyUrl && <a className="underline text-sm" href={provider.privacyUrl} target="_blank" rel="noreferrer">{t('lab.ai.privacyPolicy', { name: provider.name ?? '' })}</a>}
      <label className="flex items-center gap-3"><input type="checkbox" checked={consent} disabled={!loaded || busy} onChange={e => void changeConsent(e.target.checked)} /> {t('lab.ai.allow')}</label>
    </> : <>
      <p className="text-sm text-[var(--text-secondary)]">{t('lab.ai.evidenceBody')}</p>
      {loaded && !consent ? <Link href="/settings" className="underline">{t('lab.ai.enableInSettings')}</Link> : <button className="px-4 py-2 rounded-lg border border-[var(--color-border)] disabled:opacity-50" disabled={!loaded || !configured || busy} onClick={() => void generate()}>{busy ? t('lab.ai.reviewing') : t('lab.ai.explain')}</button>}
    </>}
    {loaded && !configured && (SELF_HOSTED
      ? <p className="text-sm">{t('lab.ai.selfHostedSet')} <code>AI_MODEL</code> {t('lab.shared.and')} <code>AI_API_KEY</code> {t('lab.ai.selfHostedAfter')} <a href={`${CLOUD_URL}/?from=self-hosted-ai`} target="_blank" rel="noopener" className="underline">{t('lab.ai.selfHostedLink')}</a>{t('lab.ai.selfHostedEnd')}</p>
      : <p className="text-sm">{t('lab.ai.pending')}</p>)}
    {message && <p role="status" className="text-sm">{message}</p>}
    {offerPro && billingStatus === 'ready' && !isPro && (
      <div className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-4">
        <p className="text-sm font-medium text-[var(--text-primary)]">{t('pro.paywall.ai.title')}</p>
        <p className="text-sm text-[var(--text-secondary)]">{t('pro.paywall.ai.body')}</p>
        <Link href="/pro" className="inline-flex text-sm font-semibold text-[var(--color-accent)] underline underline-offset-4">
          {t('pro.paywall.ai.cta')}
        </Link>
      </div>
    )}
    {result && <div className="space-y-4 break-words">
      <p className="text-sm" id="ai-reading-patterns">{t('lab.ai.readingPatterns')}</p>
      {result.findings.map(f => <article key={f.evidence.id} className="space-y-2" aria-describedby="ai-reading-patterns">
        <h3 className="font-medium text-[var(--text-primary)]">{t('lab.ai.evidenceHeading', { id: f.evidence.id, a: f.evidence.variable1.habit, b: f.evidence.variable2.habit })}</h3>
        <dl className="grid grid-cols-3 gap-2 text-sm tabular-nums [&_dd]:whitespace-nowrap [&_dt]:text-xs [&_dt]:text-[var(--text-secondary)]">
          <div><dt>{t('lab.ai.observations')}</dt><dd className="font-semibold">{f.evidence.n}</dd></div>
          <div><dt>{t('lab.ai.correlation')}</dt><dd>{f.evidence.coefficient.toFixed(3)}</dd></div>
          <div><dt>{t('dashboard.pValue.label')}</dt><dd>{f.evidence.pValue.toPrecision(3)}</dd></div>
        </dl>
        <p className="text-sm">{f.interpretation ? t(`lab.ai.explanation.${f.interpretation}`) : f.explanation}</p>
      </article>)}
      {result.nextExperiment ? <section aria-labelledby="ai-next-experiment" className="space-y-2 border-t border-[var(--color-border)] pt-4">
        <h3 id="ai-next-experiment" className="font-medium text-[var(--text-primary)]">{t('lab.ai.whichChange')}</h3>
        <p className="text-sm">{t('lab.ai.directionUnknown')}</p>
        <ul className="space-y-1 text-sm">{result.nextExperiment.directions.map(d => <li key={d.independentId}>
          <Link className="underline" href={`/lab/new?${new URLSearchParams({ independent: d.independentId, dependent: d.dependentId })}`}>{t('lab.ai.changeMeasure', { change: d.change, measure: d.measure })}</Link>
          {' '}{d.power ? t('lab.ai.powerEstimate', { count: d.power.requiredDays }) : t('lab.ai.powerUnknown')}
        </li>)}</ul>
        <p className="text-sm">{t('lab.ai.nextNote')}</p>
      </section> : <p className="text-sm">{t('lab.ai.noPlan')}</p>}
      <p className="text-xs text-[var(--text-secondary)]">{t('lab.ai.limitations')}</p>
    </div>}
  </section>;
}
