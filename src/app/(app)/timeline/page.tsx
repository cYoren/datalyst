'use client';

import Link from 'next/link';
import { useState } from 'react';
import useSWR from 'swr';
import { TimelineSharePanel } from '@/components/data/TimelineSharePanel';
import { useT } from '@/i18n/client';

type Kind = 'all' | 'medication' | 'lab' | 'tracker';
type Item = { id: string; kind: Exclude<Kind, 'all'>; occurredAt: string; timeZone: string | null; label: string; value: string | null; source: 'recorded' | 'imported' | 'modeled'; provenance: string | null };
const fetcher = async (url: string) => { const response = await fetch(url, { cache: 'no-store' }); if (!response.ok) throw new Error('Request failed'); return response.json() as Promise<{ items: Item[] }>; };
const dateValue = (date: Date) => date.toISOString().slice(0, 10);

export default function TimelinePage() {
    const t = useT();
    const [kind, setKind] = useState<Kind>('all');
    const [from, setFrom] = useState(() => { const date = new Date(); date.setUTCDate(date.getUTCDate() - 30); return dateValue(date); });
    const [to, setTo] = useState(() => dateValue(new Date()));
    const query = `/api/timeline?from=${encodeURIComponent(`${from}T00:00:00.000Z`)}&to=${encodeURIComponent(`${to}T23:59:59.999Z`)}&kind=${kind}`;
    const { data, error, isLoading } = useSWR(query, fetcher);
    const groups = data?.items.reduce<Record<string, Item[]>>((result, item) => { const date = item.occurredAt.slice(0, 10); (result[date] ??= []).push(item); return result; }, {}) ?? {};

    return <main className="mx-auto max-w-3xl space-y-6 pb-20">
        <header><Link href="/data" className="text-sm underline underline-offset-4">{t('data.timeline.back')}</Link><h1 className="mt-3 text-3xl font-semibold text-[var(--text-primary)]">{t('data.timeline.title')}</h1><p className="mt-2 text-[var(--text-secondary)]">{t('data.timeline.description')}</p></header>
        <section aria-label={t('data.timeline.filters')} className="grid gap-4 rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] p-4 sm:grid-cols-3">
            <label className="space-y-1 text-sm font-medium"><span>{t('data.timeline.kind')}</span><select className="min-h-11 w-full rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3" value={kind} onChange={event => setKind(event.target.value as Kind)}><option value="all">{t('data.timeline.kind.all')}</option><option value="medication">{t('data.timeline.kind.medication')}</option><option value="lab">{t('data.timeline.kind.lab')}</option><option value="tracker">{t('data.timeline.kind.tracker')}</option></select></label>
            <label className="space-y-1 text-sm font-medium"><span>{t('data.timeline.from')}</span><input className="min-h-11 w-full rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3" type="date" value={from} max={to} onChange={event => setFrom(event.target.value)} /></label>
            <label className="space-y-1 text-sm font-medium"><span>{t('data.timeline.to')}</span><input className="min-h-11 w-full rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3" type="date" value={to} min={from} onChange={event => setTo(event.target.value)} /></label>
        </section>
        {isLoading && <p role="status">{t('medications.loading')}</p>}
        {error && <p role="alert">{t('data.timeline.error')}</p>}
        {!isLoading && !error && data?.items.length === 0 && <p>{t('data.timeline.empty')}</p>}
        <div className="space-y-6">{Object.entries(groups).map(([date, items]) => <section key={date} aria-labelledby={`timeline-${date}`}><h2 id={`timeline-${date}`} className="mb-2 text-lg font-semibold">{new Date(`${date}T12:00:00Z`).toLocaleDateString()}</h2><ol className="space-y-2">{items.map(item => <li key={item.id} className="rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{item.label}</p>{item.value && <p className="text-sm text-[var(--text-secondary)]">{item.value}</p>}</div><span className="text-sm text-[var(--text-secondary)]">{t(`data.timeline.kind.${item.kind}`)}</span></div><p className="mt-2 text-xs text-[var(--text-secondary)]">{new Date(item.occurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{item.timeZone ? ` · ${item.timeZone}` : ''} · {t(`data.timeline.source.${item.source}`)}{item.provenance ? ` · ${item.provenance}` : ''}</p></li>)}</ol></section>)}</div>
        <TimelineSharePanel />
    </main>;
}
