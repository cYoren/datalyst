/**
 * Public result card page.
 *
 * The token in the path is the only credential and reveals nothing about the finding.
 * The page title is generic; the body shows only the summary the owner chose to share.
 * Like a shared timeline, the page is private to whoever has the link: no index, no cache.
 */

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { Flame, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { ShareCta } from '@/components/share/ShareCta';
import { canonicalUrl } from '@/lib/brand';
import { shareCardView } from '@/lib/share-card';
import { callerAddress, isShareToken } from '@/lib/timeline-share';
import { allowPublicShareCardRead, readPublicShareCard } from '@/services/share-card.service';
import { getI18n } from '@/i18n/server';

interface PageProps {
    params: Promise<{ token: string }>;
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { token } = await params;
    const { t } = await getI18n();
    const appUrl = canonicalUrl('/');
    const ogImage = `${appUrl}/api/og/card/${token}`;
    return {
        title: t('share.card.meta.title'),
        description: t('share.card.meta.description'),
        robots: { index: false, follow: false, nocache: true },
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

    // A path that cannot be one of our tokens is answered before it is counted, so a scanner
    // cannot spend a real visitor's allowance or fill the counter table with garbage.
    if (!isShareToken(token)) notFound();

    let address = 'unknown';
    try {
        address = callerAddress(await headers());
    } catch {
        // No request scope: the limiter still counts the fallback bucket.
    }

    if (!(await allowPublicShareCardRead(address))) {
        return (
            <main className="mx-auto min-h-dvh max-w-2xl space-y-3 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(3rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
                <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">{t('share.card.limitedTitle')}</h1>
                <p className="text-[var(--color-text-secondary)]">{t('share.card.limitedBody')}</p>
            </main>
        );
    }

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
