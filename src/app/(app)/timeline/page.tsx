'use client';

import useSWR from 'swr';
import { Card } from '@/components/ui/Card';
import { fetcher } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';

type TimelineEntry = { id: string; logicalDate: string; note?: string | null; habit: { name: string; icon: string } };
type TimelineDose = { id: string; takenAt: string; amount: number; medication: { name: string; doseUnit: string } };

export default function TimelinePage() {
    const t = useTranslations();
    const { data, isLoading } = useSWR<{ entries: TimelineEntry[]; doses: TimelineDose[] }>('/api/timeline', fetcher);
    const items = [
        ...(data?.entries ?? []).map((entry) => ({ id: `entry-${entry.id}`, at: entry.logicalDate, title: entry.habit.name, detail: entry.note || t('timeline.trackerEntry'), icon: entry.habit.icon })),
        ...(data?.doses ?? []).map((dose) => ({ id: `dose-${dose.id}`, at: dose.takenAt, title: dose.medication.name, detail: `${dose.amount} ${dose.medication.doseUnit}`, icon: '💊' })),
    ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

    return (
        <div className="space-y-8 pb-20">
            <header><h1 className="text-3xl font-semibold text-[var(--text-primary)]">{t('timeline.title')}</h1><p className="mt-2 text-[var(--text-secondary)]">{t('timeline.description')}</p></header>
            <Card className="divide-y divide-[var(--color-border)] p-5 sm:p-6">
                {isLoading ? <p className="py-6 text-sm text-[var(--text-secondary)]">{t('timeline.loading')}</p> : items.length === 0 ? <p className="py-6 text-sm text-[var(--text-secondary)]">{t('timeline.empty')}</p> : items.map((item) => <div key={item.id} className="flex gap-3 py-4 first:pt-0 last:pb-0"><span aria-hidden className="text-lg">{item.icon}</span><div className="min-w-0 flex-1"><p className="font-medium text-[var(--text-primary)]">{item.title}</p><p className="mt-1 text-sm text-[var(--text-secondary)]">{item.detail}</p></div><time className="shrink-0 text-xs text-[var(--text-tertiary)]">{new Date(item.at).toLocaleString()}</time></div>)}
            </Card>
        </div>
    );
}
