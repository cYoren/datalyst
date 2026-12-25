/**
 * Public result card page.
 *
 * The token in the path is the only credential and reveals nothing about the finding.
 * The page title is generic; the body shows only the summary the owner chose to share.
 */

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Flame, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { ShareCta } from '@/components/share/ShareCta';
import { canonicalUrl } from '@/lib/brand';
import { shareCardView } from '@/lib/share-card';
import { findPublicShareCard, readPublicShareCard } from '@/services/share-card.service';
import { getI18n } from '@/i18n/server';

interface PageProps {
    params: Promise<{ token: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { token } = await params;
    const { t } = await getI18n();
    const card = await findPublicShareCard(token);
    if (!card) return { title: t('share.card.meta.title') };

    const appUrl = canonicalUrl('/');
    const ogImage = `${appUrl}/api/og/card/${token}`;
    return {
        title: t('share.card.meta.title'),
        description: t('share.card.meta.description'),
        alternates: { canonical: canonicalUrl(`/share/card/${token}`) },
        openGraph: {
            title: t('share.card.meta.title'),
            description: t('share.card.meta.description'),
            images: [ogImage],
            type: 'article',
        },
        twitter: {
            card: 'summary_large_image',
            title: t('share.card.meta.title'),
            description: t('share.card.meta.description'),
            images: [ogImage],
        },
    };
}

export default async function ShareCardPage({ params }: PageProps) {
    const { token } = await params;
    const { t } = await getI18n();
    const card = await readPublicShareCard(token);
    if (!card) notFound();

    const view = shareCardView(card.payload, t);
    const Icon = card.payload.kind === 'correlation' ? Sparkles : Flame;

    return (
        <div className="min-h-dvh bg-[var(--color-bg-subtle)] pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(3rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
            <main className="mx-auto max-w-2xl space-y-6">
                <header className="space-y-3 text-center">
                    <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-violet)]/15 px-3 py-1 text-sm font-medium text-[var(--color-violet)]">
                        <Icon className="h-4 w-4" aria-hidden />
                        {view.badge}
                    </div>
                    <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-[var(--color-text-primary)]">
                        {view.headline}
                    </h1>
                </header>

                <Card className="space-y-6 p-6 text-center">
                    <p className="text-base text-[var(--text-secondary)]">{view.sentence}</p>
                    <dl className="grid grid-cols-2 gap-4 border-t border-[var(--color-border)] pt-4">
                        {view.stats.map((stat) => (
                            <div key={stat.label} className="min-w-0 text-center">
                                <dt className="label-mono">{stat.label}</dt>
                                <dd className="mt-1 font-display text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                                    {stat.value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </Card>

                <ShareCta
                    path={`/share/card/${token}`}
                    shareTitle={view.shareTitle}
                    shareText={view.shareText}
                />
            </main>
        </div>
    );
}
