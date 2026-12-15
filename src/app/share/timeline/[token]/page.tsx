/**
 * A read-only timeline shared with a clinician.
 *
 * The token in the path is the only credential. Nothing here is indexed, cached
 * or linked to an account: an expired or revoked token is a plain 404, the same
 * as a token that never existed.
 */

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getI18n } from '@/i18n/server';
import type { Locale } from '@/i18n/config';
import { callerAddress, isShareToken } from '@/lib/timeline-share';
import { allowPublicShareRead, readPublicTimelineShare } from '@/services/timeline-share.service';

interface PageProps {
    params: Promise<{ token: string }>;
}

// Constant, so it cannot reveal whether a token exists. The response headers in
// next.config.ts repeat noindex and no-store for crawlers and proxies.
export const metadata: Metadata = {
    title: 'Datalyst',
    robots: { index: false, follow: false, nocache: true },
};

export const dynamic = 'force-dynamic';

function formatDay(value: Date, locale: Locale) {
    return value.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatTime(value: Date, timeZone: string, locale: Locale) {
    try {
        return value.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone });
    } catch {
        // A stored zone the runtime does not know must not break the page.
        return value.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    }
}

export default async function SharedTimelinePage({ params }: PageProps) {
    const { token } = await params;
    // A path that cannot be one of our tokens is answered before it is counted, so a scanner
    // cannot spend a real visitor's allowance or fill the counter table with garbage.
    if (!isShareToken(token)) notFound();

    const { locale, t } = await getI18n();

    let address = 'unknown';
    try {
        address = callerAddress(await headers());
    } catch {
        // No request scope: the limiter still counts the fallback bucket.
    }

    if (!(await allowPublicShareRead(address))) {
        return (
            <main className="mx-auto min-h-dvh max-w-3xl space-y-3 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(3rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
                <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">{t('share.timeline.limitedTitle')}</h1>
                <p className="text-[var(--color-text-secondary)]">{t('share.timeline.limitedBody')}</p>
            </main>
        );
    }

    const share = await readPublicTimelineShare(token);
    if (!share) notFound();

    const name = share.ownerLabel || t('share.timeline.patientFallback');
    const sourceLabel = (source: string) => t(`data.timeline.source.${source}`);

    return (
        <div className="min-h-dvh bg-[var(--color-bg-subtle)] pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(3rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
            <div className="mx-auto max-w-3xl space-y-6">
                <header className="space-y-2">
                    <h1 className="text-3xl font-semibold text-[var(--color-text-primary)]">
                        {t('share.timeline.title', { name })}
                    </h1>
                    <p className="text-[var(--color-text-secondary)]">
                        {t('share.timeline.period', {
                            from: formatDay(share.periodStart, locale),
                            to: formatDay(share.periodEnd, locale),
                        })}
                    </p>
                    <p className="text-sm text-[var(--color-text-secondary)]">
                        {t('share.timeline.expires', { date: formatDay(share.expiresAt, locale) })}
                    </p>
                </header>

                {share.includeMedications && (
                    <section aria-labelledby="shared-medications" className="space-y-3 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5">
                        <h2 id="shared-medications" className="text-xl font-medium text-[var(--color-text-primary)]">
                            {t('share.timeline.medications')}
                        </h2>
                        {share.medications.length === 0 ? (
                            <p className="text-sm text-[var(--color-text-secondary)]">{t('share.timeline.noMedications')}</p>
                        ) : (
                            <ul className="divide-y divide-[var(--color-border)]">
                                {share.medications.map((medication) => (
                                    <li key={`${medication.name}-${medication.formulation ?? ''}`} className="space-y-1 py-3">
                                        <p className="font-medium text-[var(--color-text-primary)]">
                                            {medication.name}
                                            {medication.strength ? ` ${medication.strength}` : ''}
                                            {medication.archived ? ` · ${t('share.timeline.archived')}` : ''}
                                        </p>
                                        <p className="text-sm text-[var(--color-text-secondary)]">
                                            {[
                                                medication.formulation,
                                                medication.dose,
                                                medication.route,
                                                medication.schedule
                                                    ? `${t('share.timeline.schedule')}: ${medication.schedule}`
                                                    : null,
                                            ].filter(Boolean).join(' · ')}
                                        </p>
                                        <p className="text-sm text-[var(--color-text-secondary)]">
                                            {t('share.timeline.adherence', {
                                                taken: medication.taken,
                                                skipped: medication.skipped,
                                                missed: medication.missed,
                                            })}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}

                {share.includeMedications && share.doses.length > 0 && (
                    <section aria-labelledby="shared-doses" className="space-y-3 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5">
                        <h2 id="shared-doses" className="text-xl font-medium text-[var(--color-text-primary)]">
                            {t('share.timeline.doses')}
                        </h2>
                        <p className="text-sm text-[var(--color-text-secondary)]">{t('share.timeline.dosesNote')}</p>
                        <ol className="divide-y divide-[var(--color-border)]">
                            {share.doses.map((dose, index) => (
                                <li key={`${dose.occurredAt.toISOString()}-${dose.medication}-${index}`} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                                    <span className="text-[var(--color-text-primary)]">
                                        {dose.medication}
                                        {dose.amount ? ` · ${dose.amount}` : ''}
                                    </span>
                                    <span className="text-[var(--color-text-secondary)]">
                                        {formatDay(dose.occurredAt, locale)} {formatTime(dose.occurredAt, dose.timeZone, locale)} · {t(`share.timeline.doseStatus.${dose.status}`)}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </section>
                )}

                {share.includeLabs && (
                    <section aria-labelledby="shared-labs" className="space-y-3 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5">
                        <h2 id="shared-labs" className="text-xl font-medium text-[var(--color-text-primary)]">
                            {t('share.timeline.labs')}
                        </h2>
                        {share.labs.length === 0 ? (
                            <p className="text-sm text-[var(--color-text-secondary)]">{t('share.timeline.noLabs')}</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <caption className="sr-only">{t('share.timeline.labsCaption')}</caption>
                                    <thead className="text-[var(--color-text-secondary)]">
                                        <tr className="border-b border-[var(--color-border)]">
                                            <th scope="col" className="py-2 pr-3 font-medium">{t('share.timeline.lab.collected')}</th>
                                            <th scope="col" className="py-2 pr-3 font-medium">{t('share.timeline.lab.test')}</th>
                                            <th scope="col" className="py-2 pr-3 font-medium">{t('share.timeline.lab.result')}</th>
                                            <th scope="col" className="py-2 pr-3 font-medium">{t('share.timeline.lab.reference')}</th>
                                            <th scope="col" className="py-2 font-medium">{t('share.timeline.lab.source')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {share.labs.map((lab, index) => (
                                            <tr key={`${lab.name}-${lab.collectedAt.toISOString()}-${index}`} className="border-b border-[var(--color-border)] align-top">
                                                <td className="py-2 pr-3 text-[var(--color-text-secondary)]">{formatDay(lab.collectedAt, locale)}</td>
                                                <td className="py-2 pr-3 text-[var(--color-text-primary)]">{lab.name}</td>
                                                <td className="py-2 pr-3 text-[var(--color-text-primary)]">
                                                    {lab.value}{lab.unit ? ` ${lab.unit}` : ''}
                                                </td>
                                                <td className="py-2 pr-3 text-[var(--color-text-secondary)]">{lab.referenceRange ?? t('share.timeline.lab.noReference')}</td>
                                                <td className="py-2 text-[var(--color-text-secondary)]">
                                                    {sourceLabel(lab.source)}
                                                    {lab.provenance ? ` · ${lab.provenance}` : ''}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                )}

                {share.includeSymptoms && (
                    <section aria-labelledby="shared-symptoms" className="space-y-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5">
                        <h2 id="shared-symptoms" className="text-xl font-medium text-[var(--color-text-primary)]">
                            {t('share.timeline.symptoms')}
                        </h2>
                        {share.symptoms.length === 0 ? (
                            <p className="text-sm text-[var(--color-text-secondary)]">{t('share.timeline.noSymptoms')}</p>
                        ) : (
                            share.symptoms.map((series) => (
                                <div key={`${series.tracker}-${series.variable}`} className="space-y-1">
                                    <h3 className="font-medium text-[var(--color-text-primary)]">
                                        {series.tracker} · {series.variable}
                                    </h3>
                                    <p className="text-sm text-[var(--color-text-secondary)]">
                                        {t('share.timeline.daysRecorded', { count: series.points.length })}
                                    </p>
                                    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--color-text-primary)]">
                                        {series.points.map((point) => (
                                            <li key={`${series.tracker}-${series.variable}-${point.date}`}>
                                                {t('share.timeline.dayValue', {
                                                    date: point.date.split('-').reverse().join('/'),
                                                    value: `${point.value}${series.unit ? ` ${series.unit}` : ''}`,
                                                })}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))
                        )}
                    </section>
                )}

                <footer className="space-y-2 pt-2 text-sm text-[var(--color-text-secondary)]">
                    <p>{t('share.timeline.footer.generated')}</p>
                    <p>{t('share.timeline.footer.provenance')}</p>
                    <p>{t('share.timeline.footer.notMedicalRecord')}</p>
                </footer>
            </div>
        </div>
    );
}
