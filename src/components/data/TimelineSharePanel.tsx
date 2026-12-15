'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useOptionalToast } from '@/components/ui/Toast';
import { useOrigin } from '@/lib/useOrigin';
import { useT } from '@/i18n/client';
import type { Translate } from '@/i18n/translate';

type Share = {
    id: string;
    periodStart: string;
    periodEnd: string;
    includeMedications: boolean;
    includeLabs: boolean;
    includeSymptoms: boolean;
    createdAt: string;
    expiresAt: string;
    revokedAt: string | null;
    lastViewedAt: string | null;
    viewCount: number;
};

const PERIODS = [30, 90, 180] as const;
const EXPIRIES = [7, 14, 30] as const;

const fetcher = async (url: string) => {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Request failed');
    return response.json() as Promise<{ shares: Share[] }>;
};

/** A calendar date, formatted as a date: the moment it was stored is not what the reader needs. */
function formatDay(iso: string) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
}

function contentsOf(share: Share, t: Translate) {
    return [
        share.includeMedications ? t('data.timeline.share.medications') : null,
        share.includeLabs ? t('data.timeline.share.labs') : null,
        share.includeSymptoms ? t('data.timeline.share.symptoms') : null,
    ].filter(Boolean).join(' · ');
}

export function TimelineSharePanel() {
    const t = useT();
    const origin = useOrigin();
    const { data, error: loadFailed, mutate } = useSWR('/api/timeline/shares', fetcher);
    const [periodDays, setPeriodDays] = useState<number>(30);
    const [expiresInDays, setExpiresInDays] = useState<number>(30);
    const [includeMedications, setIncludeMedications] = useState(true);
    const [includeLabs, setIncludeLabs] = useState(true);
    const [includeSymptoms, setIncludeSymptoms] = useState(false);
    const [creating, setCreating] = useState(false);
    const [newToken, setNewToken] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState('');

    // A link that expired while this page was open is not an active link.
    const shares = (data?.shares ?? []).filter(
        (share) => share.revokedAt === null && new Date(share.expiresAt) > new Date(),
    );

    const create = async () => {
        if (!includeMedications && !includeLabs && !includeSymptoms) {
            setError(t('data.timeline.share.selectOne'));
            return;
        }
        setCreating(true);
        setError('');
        setNewToken(null);
        setCopied(false);
        try {
            const response = await fetch('/api/timeline/shares', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ periodDays, expiresInDays, includeMedications, includeLabs, includeSymptoms }),
            });
            const body = await response.json().catch(() => null) as { token?: string } | null;
            if (response.status === 403) throw new Error(t('data.timeline.share.consent'));
            if (response.status === 409) throw new Error(t('data.timeline.share.limit'));
            if (response.status === 429) throw new Error(t('data.timeline.share.slowDown'));
            if (!response.ok || !body?.token) throw new Error(t('data.timeline.share.createError'));
            setNewToken(body.token);
            await mutate();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : t('data.timeline.share.createError'));
        } finally {
            setCreating(false);
        }
    };

    const toast = useOptionalToast();
    const [pendingRevoke, setPendingRevoke] = useState<Share | null>(null);
    const [revoking, setRevoking] = useState(false);

    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 2000);
        return () => clearTimeout(timer);
    }, [copied]);

    const revoke = async (share: Share) => {
        setRevoking(true);
        try {
            const response = await fetch(`/api/timeline/shares/${share.id}`, { method: 'DELETE' });
            if (!response.ok) {
                setError(t('data.timeline.share.revokeError'));
            } else {
                toast?.info(t('data.timeline.share.revokedToast'));
            }
            await mutate();
        } finally {
            setRevoking(false);
            setPendingRevoke(null);
        }
    };

    const copy = async () => {
        if (!newToken) return;
        try {
            await navigator.clipboard.writeText(`${origin}/share/timeline/${newToken}`);
            setCopied(true);
        } catch {
            setError(t('data.timeline.share.copyError'));
        }
    };

    return (
        <Card className="space-y-4 p-6">
            <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('data.timeline.share.title')}</h2>
                <p className="text-sm text-[var(--text-secondary)]">{t('data.timeline.share.description')}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1 text-sm font-medium">
                    <span>{t('data.timeline.share.period')}</span>
                    <select
                        className="min-h-11 w-full rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3"
                        value={periodDays}
                        onChange={(event) => setPeriodDays(Number(event.target.value))}
                    >
                        {PERIODS.map((days) => (
                            <option key={days} value={days}>{t(`data.timeline.share.period.${days}`)}</option>
                        ))}
                    </select>
                </label>
                <label className="space-y-1 text-sm font-medium">
                    <span>{t('data.timeline.share.expiry')}</span>
                    <select
                        className="min-h-11 w-full rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3"
                        value={expiresInDays}
                        onChange={(event) => setExpiresInDays(Number(event.target.value))}
                    >
                        {EXPIRIES.map((days) => (
                            <option key={days} value={days}>{t(`data.timeline.share.expiry.${days}`)}</option>
                        ))}
                    </select>
                </label>
            </div>

            <fieldset className="space-y-2">
                <legend className="text-sm font-medium">{t('data.timeline.share.contents')}</legend>
                <label className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <input type="checkbox" className="h-5 w-5 accent-[var(--color-accent)]" checked={includeMedications} onChange={(event) => setIncludeMedications(event.target.checked)} />
                    <span>{t('data.timeline.share.medications')}</span>
                </label>
                <label className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <input type="checkbox" className="h-5 w-5 accent-[var(--color-accent)]" checked={includeLabs} onChange={(event) => setIncludeLabs(event.target.checked)} />
                    <span>{t('data.timeline.share.labs')}</span>
                </label>
                <label className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <input type="checkbox" className="h-5 w-5 accent-[var(--color-accent)]" checked={includeSymptoms} onChange={(event) => setIncludeSymptoms(event.target.checked)} />
                    <span>{t('data.timeline.share.symptoms')}</span>
                </label>
            </fieldset>

            <Button onClick={create} isLoading={creating}>{t('data.timeline.share.create')}</Button>
            {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}

            {newToken && (
                <div className="space-y-2 rounded-lg border border-[var(--color-accent)] bg-[var(--color-bg-subtle)] p-4">
                    <p className="text-sm font-medium text-[var(--text-primary)]">{t('data.timeline.share.created')}</p>
                    <code className="block select-all break-all rounded bg-[var(--color-bg-card)] p-2 text-sm text-[var(--text-primary)]">
                        {`${origin}/share/timeline/${newToken}`}
                    </code>
                    <div className="flex gap-3">
                        <Button size="sm" onClick={copy}>{copied ? t('common.actions.copied') : t('data.timeline.share.copy')}</Button>
                        <Button size="sm" variant="outline" onClick={() => setNewToken(null)}>{t('common.actions.done')}</Button>
                    </div>
                </div>
            )}

            <div className="space-y-2 border-t border-[var(--color-border)] pt-4">
                <h3 className="text-sm font-medium text-[var(--text-primary)]">{t('data.timeline.share.active')}</h3>
                {loadFailed
                    ? <p role="alert" className="text-sm text-[var(--color-error)]">{t('data.timeline.share.loadError')}</p>
                    : shares.length === 0
                        ? <p className="text-sm text-[var(--text-secondary)]">{t('data.timeline.share.none')}</p>
                        : <ul className="divide-y divide-[var(--color-border)]">
                            {shares.map((share) => (
                                <li key={share.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                    <div className="min-w-0 space-y-1">
                                        <p className="text-sm text-[var(--text-primary)]">{contentsOf(share, t)}</p>
                                        <p className="text-xs text-[var(--text-secondary)]">
                                            {t('data.timeline.share.linkLine', {
                                                from: formatDay(share.periodStart),
                                                to: formatDay(share.periodEnd),
                                                date: formatDay(share.expiresAt),
                                                count: share.viewCount,
                                            })}
                                        </p>
                                    </div>
                                    <Button size="sm" variant="outline" onClick={() => setPendingRevoke(share)}>{t('data.timeline.share.revoke')}</Button>
                                </li>
                            ))}
                        </ul>}
            </div>
            <ConfirmDialog
                isOpen={pendingRevoke !== null}
                title={t('data.timeline.share.revokeTitle')}
                description={t('data.timeline.share.revokeConfirm')}
                confirmLabel={t('data.timeline.share.revokeAction')}
                cancelLabel={t('common.actions.cancel')}
                closeLabel={t('common.actions.close')}
                isLoading={revoking}
                onCancel={() => setPendingRevoke(null)}
                onConfirm={async () => {
                    if (!pendingRevoke) return;
                    await revoke(pendingRevoke);
                }}
            />
        </Card>
    );
}
