'use client';
import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { fetcher } from '@/lib/hooks';
import { useT } from '@/i18n/client';

export default function ExperimentProofs({ id }: { id: string }) {
    const t = useT();
    const url = `/api/experiments/${encodeURIComponent(id)}/attestations`;
    const { data, mutate } = useSWR<{ records: { kind: string; mode: string; status: string }[] }>(url, fetcher);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function retry() {
        setBusy(true); setError('');
        try {
            const response = await fetch(url, { method: 'POST' });
            if (!response.ok) throw new Error(t('lab.proofs.refreshError'));
            await mutate();
        } catch { setError(t('lab.proofs.refreshRetry')); }
        finally { setBusy(false); }
    }
    return <section className="rounded-2xl bg-[var(--color-bg-card)] p-5 space-y-3">
        <h2 className="font-semibold text-[var(--color-text-primary)]">{t('lab.proofs.title')}</h2>
        <p className="text-sm text-[var(--color-text-secondary)]">{t('lab.proofs.body')}</p>
        {data?.records?.map(record => <p key={record.kind} className="text-sm text-[var(--color-text-secondary)]">
            {record.kind === 'PREREG' ? t('lab.proofs.registeredPlan') : t('lab.proofs.frozenResults')}: {record.status === 'SIGNED' ? t('lab.proofs.signedOffchain') : record.status === 'CONFIRMED' ? t('lab.proofs.anchored') : record.status === 'UNAVAILABLE' ? t('lab.proofs.frozenNoSigning') : t('lab.proofs.frozenPending')}
        </p>)}
        {data?.records?.length === 0 && <p className="text-sm text-[var(--color-text-secondary)]">{t('lab.proofs.empty')}</p>}
        <div className="flex flex-wrap items-center gap-4 text-sm">
            <a href={url} className="min-h-11 inline-flex items-center text-[var(--color-accent)]">{t('lab.proofs.export')}</a>
            <Link href="/verify" className="min-h-11 inline-flex items-center text-[var(--color-accent)]">{t('lab.proofs.verify')}</Link>
            <button onClick={retry} disabled={busy} className="min-h-11 text-[var(--color-accent)] disabled:opacity-50">{busy ? t('lab.proofs.checking') : t('lab.proofs.retry')}</button>
        </div>
        {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
        <p className="text-xs text-[var(--color-text-secondary)]">{t('lab.proofs.footer')}</p>
    </section>;
}
