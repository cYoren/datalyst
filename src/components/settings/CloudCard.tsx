'use client';

import { useEffect, useState } from 'react';
import { Cloud, Smartphone, HeartPulse, Sparkles, ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CLOUD_URL, SELF_HOSTED } from '@/lib/self-hosted';
import { useT } from '@/i18n/client';

const HIDE_KEY = 'datalyst.cloudCard.hiddenUntil';

/**
 * Self-hosted only. Shown in Settings, never as a popup: the reader is already
 * thinking about their data. Leads with what they built (loss aversion), lists
 * what Cloud adds in serial-position order (phone first, backups last), and the
 * CTA carries their data across so switching costs nothing.
 */
export function CloudCard({ onExport }: { onExport: () => Promise<void> }) {
    const t = useT();
    const [trackers, setTrackers] = useState<number | null>(null);
    const [hidden, setHidden] = useState(true);

    useEffect(() => {
        if (!SELF_HOSTED) return;
        const snoozed = () => {
            try { return Number(localStorage.getItem(HIDE_KEY) ?? 0) > Date.now(); } catch { return false; }
        };
        void fetch('/api/habits')
            .then((res) => (res.ok ? res.json() : []))
            .then((habits: unknown[]) => setTrackers(habits.length))
            .catch(() => setTrackers(null))
            .finally(() => setHidden(snoozed()));
    }, []);

    if (!SELF_HOSTED || hidden) return null;

    const hide = () => {
        try { localStorage.setItem(HIDE_KEY, String(Date.now() + 30 * 864e5)); } catch { /* still hide this visit */ }
        setHidden(true);
    };

    const move = async () => {
        await onExport();
        window.open(`${CLOUD_URL}/register?from=self-hosted`, '_blank', 'noopener');
    };

    const yours = trackers
        ? t('settings.cloud.yours', { count: trackers })
        : t('settings.cloud.yoursFallback');

    return (
        <Card className="p-6 space-y-4 paper-lift border border-[var(--color-accent)]/40">
            <div className="flex items-start gap-3">
                <Cloud className="mt-1 h-5 w-5 shrink-0 text-[var(--color-accent)]" aria-hidden />
                <div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.cloud.title')}</h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                        {yours} {t('settings.cloud.body')}
                    </p>
                </div>
            </div>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                <li className="flex gap-2"><Smartphone className="h-4 w-4 shrink-0 text-[var(--color-accent)]" aria-hidden /><span><strong className="text-[var(--text-primary)]">{t('settings.cloud.feature.appsBold')}</strong> {t('settings.cloud.feature.apps')}</span></li>
                <li className="flex gap-2"><HeartPulse className="h-4 w-4 shrink-0 text-[var(--color-accent)]" aria-hidden /><span>{t('settings.cloud.feature.health')}</span></li>
                <li className="flex gap-2"><Sparkles className="h-4 w-4 shrink-0 text-[var(--color-accent)]" aria-hidden /><span>{t('settings.cloud.feature.ai')}</span></li>
                <li className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-[var(--color-accent)]" aria-hidden /><span><strong className="text-[var(--text-primary)]">{t('settings.cloud.feature.backupsBold')}</strong> {t('settings.cloud.feature.backups')}</span></li>
            </ul>
            <div className="flex flex-wrap items-center gap-3">
                <Button onClick={move}>{t('settings.cloud.move')}</Button>
                <button onClick={hide} className="min-h-[44px] px-2 text-sm text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]">
                    {t('settings.cloud.notNow')}
                </button>
            </div>
            <p className="text-xs text-[var(--text-tertiary)]">
                {t('settings.cloud.footnote')}
            </p>
        </Card>
    );
}
