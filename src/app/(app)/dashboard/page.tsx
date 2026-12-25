'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AiInsightsPanel } from '@/components/insights/AiInsightsPanel';
import { ShareResultButton } from '@/components/share/ShareResultButton';

import { HabitCard } from '@/components/habits/HabitCard';
import ActivityCalendar from '@/components/dashboard/ActivityCalendar';
import { TodaysLogWidget } from '@/components/dashboard/TodaysLogWidget';
import { QuickLogBar } from '@/components/dashboard/QuickLogBar';
import { FirstWeekCard } from '@/components/dashboard/FirstWeekCard';
import { TodayVsAverage } from '@/components/dashboard/TodayVsAverage';
import { ProtocolCommandCenter } from '@/components/dashboard/ProtocolCommandCenter';
import AdHocLogModal from '@/components/dashboard/AdHocLogModal';
import { MoreQuestionsCard } from '@/components/dashboard/MoreQuestionsCard';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { TrendingUp, ArrowUpRight, FlaskConical, Sparkles } from 'lucide-react';
import { SectionLabel } from '@/components/ui/SectionLabel';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import { useDashboard } from '@/lib/hooks';
import { track } from '@/lib/posthog';
import { useT } from '@/i18n/client';
import { useBilling } from '@/providers/BillingProvider';
import { firstRealCorrelation, shouldShowCorrelationPaywall } from '@/lib/paywall';
import { effectiveTrialDays, plansByPackage } from '@/lib/billing/plans';
import Link from 'next/link';
import { InfoTooltip } from '@/components/ui/Tooltip';
import { isMedicationVariableId } from '@/lib/medication-variables';
import type { HabitSchedule } from '@/types';

interface DashboardCorrelation {
    variable1: { id: string; habit: string };
    variable2: { id: string; habit: string };
    text: string;
    pValue: number;
    n: number;
}

function formatP(p: number) {
    return p < 0.001 ? '<0.001' : p.toFixed(3);
}

/**
 * An insight card opens the Lab only when the pair can be tested there. A medication pair comes
 * from the Medications screen, so its card is a reading a person cannot act on from here: no
 * button, no hover, no arrow that promises a destination.
 */
function InsightCard({
    actionable,
    onClick,
    className,
    children,
}: {
    actionable: boolean;
    onClick: () => void;
    className: string;
    children: React.ReactNode;
}) {
    const classes = cn(className, actionable && 'transition-colors hover:bg-[var(--color-bg-subtle)]');
    if (!actionable) return <div className={classes}>{children}</div>;
    return (
        <button type="button" onClick={onClick} className={classes}>
            {children}
        </button>
    );
}

/** The line that says what the card does with the pair, and the arrow only when it leads somewhere. */
function InsightPairLabel({
    actionable,
    tone = 'primary',
    children,
}: {
    actionable: boolean;
    tone?: 'primary' | 'secondary';
    children: React.ReactNode;
}) {
    const primary = tone === 'primary';
    return (
        <span
            className={cn(
                'label-mono flex items-center',
                primary ? 'gap-1.5 text-[var(--text-primary)]' : 'gap-1 shrink-0 text-[var(--text-tertiary)]',
                actionable && 'group-hover:text-[var(--color-accent)]'
            )}
        >
            {children}
            {actionable && (
                <ArrowUpRight className={primary ? 'h-3.5 w-3.5' : 'h-4 w-4'} suppressHydrationWarning />
            )}
        </span>
    );
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <span className="flex flex-col gap-1">
            <span className="label-mono">{label}</span>
            <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">{value}</span>
        </span>
    );
}

export default function DashboardPage() {
    const t = useT();
    const router = useRouter();
    const { habits, stats, insights, readiness, isLoading, isError, hasData, refresh: refreshHabits } = useDashboard();
    const [isAdHocModalOpen, setIsAdHocModalOpen] = useState(false);
    const [correlationModal, setCorrelationModal] = useState<'celebration' | 'paywall' | null>(null);
    const [shareIncludeNames, setShareIncludeNames] = useState(false);
    const [newInsightText, setNewInsightText] = useState<string | null>(null);
    const billing = useBilling();
    // Small screens show one insight so the check-in stays near the top.
    const [showAllInsights, setShowAllInsights] = useState(false);
    // One `insight_viewed` per visit, not per revalidate: the count is the same answer.
    const insightReported = useRef(false);

    useEffect(() => {
        const count = insights?.correlations?.length ?? 0;
        if (count === 0 || insightReported.current) return;
        insightReported.current = true;
        track('insight_viewed', { surface: 'today', count });
    }, [insights]);

    // First-insight celebration + new insight detection
    useEffect(() => {
        if (!insights?.correlations || insights.correlations.length === 0) return;

        const seen = localStorage.getItem('datalyst_insight_celebrated');
        if (!seen) {
            // localStorage is client-only, so this has to run after hydration.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCorrelationModal('celebration');
            localStorage.setItem('datalyst_insight_celebrated', '1');
            localStorage.setItem('datalyst_seen_insight_count', String(insights.correlations.length));
            return;
        }

        // Check for new insights since last visit
        const prevCount = parseInt(localStorage.getItem('datalyst_seen_insight_count') || '0', 10);
        if (insights.correlations.length > prevCount) {
            setNewInsightText(insights.correlations[0].text);
            localStorage.setItem('datalyst_seen_insight_count', String(insights.correlations.length));
        }
    }, [insights]);

    // First real correlation paywall: free users see it once, after billing resolves.
    useEffect(() => {
        if (!insights?.correlations) return;
        if (billing.status !== 'ready') return;
        let alreadySeen = false;
        try {
            alreadySeen = localStorage.getItem('datalyst_correlation_paywall_seen') === '1';
        } catch {
            alreadySeen = false;
        }
        if (!shouldShowCorrelationPaywall({
            correlations: insights.correlations,
            isPro: billing.isPro,
            billingReady: billing.status === 'ready',
            alreadySeen,
        })) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCorrelationModal((current) => current === 'celebration' ? current : 'paywall');
    }, [insights, billing.status, billing.isPro]);

    const realCorrelation = firstRealCorrelation<DashboardCorrelation>(insights?.correlations);
    const paywallTrialDays = effectiveTrialDays(plansByPackage(billing.packages).annual ?? null);

    const paywallEligible = () => {
        let alreadySeen = false;
        try {
            alreadySeen = localStorage.getItem('datalyst_correlation_paywall_seen') === '1';
        } catch {
            alreadySeen = false;
        }
        return shouldShowCorrelationPaywall({
            correlations: insights?.correlations,
            isPro: billing.isPro,
            billingReady: billing.status === 'ready',
            alreadySeen,
        });
    };

    const markPaywallSeen = () => {
        try {
            localStorage.setItem('datalyst_correlation_paywall_seen', '1');
        } catch {
            /* storage unavailable: the paywall will try again next visit */
        }
    };

    const dismissCorrelationModal = () => {
        setShareIncludeNames(false);
        if (correlationModal === 'celebration') {
            setCorrelationModal(paywallEligible() ? 'paywall' : null);
            return;
        }
        if (correlationModal === 'paywall') markPaywallSeen();
        setCorrelationModal(null);
    };

    /**
     * A pattern is between two *variables*; an experiment is between two *trackers*. When both
     * variables belong to one tracker the pair cannot be tested, so the card says so instead of
     * opening a form that can only fail validation. A medication dose is the same case: it comes
     * from the Medications screen, not from a tracker, so there is nothing for the Lab to prefill.
     */
    const testablePair = (corr: DashboardCorrelation) => {
        const habit1 = habits.find(h => h.name === corr.variable1.habit);
        const habit2 = habits.find(h => h.name === corr.variable2.habit);
        return { habit1, habit2, testable: Boolean(habit1 && habit2 && habit1.id !== habit2.id) };
    };

    /** True when either variable is a dose count derived from Medications. */
    const medicationPair = (corr: DashboardCorrelation) =>
        isMedicationVariableId(corr.variable1.id) || isMedicationVariableId(corr.variable2.id);

    /** What the card says about testing the pair, which is why it is or is not a link to the Lab. */
    const pairLabel = (corr: DashboardCorrelation) => {
        if (medicationPair(corr)) return t('dashboard.insights.medicationPair');
        return testablePair(corr).testable ? t('dashboard.insights.testIt') : t('dashboard.insights.sameTracker');
    };

    const handleTestCorrelation = (corr: DashboardCorrelation) => {
        // A medication does not change because a form asked it to, so this pair stays a reading.
        if (medicationPair(corr)) return;
        const { habit1, habit2 } = testablePair(corr);
        const params = new URLSearchParams();
        if (habit1) params.set('independent', habit1.id);
        if (habit2) params.set('dependent', habit2.id);
        router.push(`/lab/new?${params.toString()}`);
    };

    const isHabitCompleted = (habitId: string) => {
        const habit = habits.find(h => h.id === habitId);
        if (!habit) return false;

        let schedule: HabitSchedule = {};
        try {
            schedule = typeof habit.schedule === 'string'
                ? JSON.parse(habit.schedule) as HabitSchedule
                : habit.schedule;
        } catch {
            schedule = typeof habit.schedule === 'string' ? {} : habit.schedule || {};
        }

        const logLimit = schedule.logLimit || 'unlimited';

        if (logLimit === 'unlimited') {
            return false;
        }

        if (logLimit === 'daily') {
            return habit.entries && habit.entries.length > 0;
        }

        return false;
    };

    if (isLoading) {
        return <DashboardSkeleton />;
    }

    if (isError && !hasData) {
        return (
            <main className="mx-auto max-w-xl p-6 text-center" role="alert">
                <h1 className="text-xl font-semibold text-[var(--text-primary)]">{t('dashboard.loadError.title')}</h1>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">{t('dashboard.loadError.body')}</p>
                <Button className="mt-5" onClick={() => void refreshHabits()}>{t('common.actions.retry')}</Button>
            </main>
        );
    }

    // An answer is a pattern the engine actually produced. Until there is one, the
    // check-in is what the dashboard is for. A recalculation is shown only while the
    // server is actually doing that work.
    const insightsLoading = Boolean(insights?.loading);
    const hasAnswer = (insights?.correlations?.length ?? 0) > 0;
    // Everything that indexes `correlations[0]` stays behind `hasAnswer` so an empty result
    // never reaches the error boundary.
    const showInsightsSection = hasAnswer || insightsLoading;

    const readinessNote = readiness && readiness.length > 0
        ? readiness.map((pair) => pair.ready
            ? t('dashboard.readiness.ready', { first: pair.first, second: pair.second })
            : t('dashboard.readiness.pending', { count: pair.daysNeeded, first: pair.first, second: pair.second })
        ).join(' ')
        : readiness === null
            ? null
            : t('dashboard.readiness.empty');

    const pendingHabits = habits.filter(h => !isHabitCompleted(h.id));
    const completedHabits = habits.filter(h => isHabitCompleted(h.id));

    return (
        <div className="flex flex-col gap-10 sm:gap-12 pb-20">
            {/* No greeting, date or header button: the nav already says Today and has Create
                tracker, and the check-in is what this screen is for. */}
            <h1 className="sr-only">{t('app.nav.today')}</h1>

            {/* Insights lead only once there is an answer. Before that the check-in is
                the first thing on the screen and the readiness note is one quiet line
                under it (ROADMAP.md W2, W3). */}
            {showInsightsSection && (
                <section aria-labelledby="insights-heading" className="space-y-4 animate-fade-in">
                    <SectionLabel
                        index={1}
                        id="insights-heading"
                        aside={<InfoTooltip text={t('dashboard.insights.tooltip')} />}
                    >
                        {t('dashboard.insights.title')}
                    </SectionLabel>

                    {newInsightText && (
                        <div className="flex items-center justify-between gap-4 bg-[var(--color-accent-light)] px-4 py-2 rounded-[var(--radius-card)]">
                            <p className="text-sm text-[var(--text-primary)]">
                                <strong className="mr-2 font-semibold text-[var(--color-accent)]">{t('dashboard.insights.newLabel')}</strong>
                                {newInsightText}
                            </p>
                            <button
                                onClick={() => setNewInsightText(null)}
                                aria-label={t('dashboard.insights.dismiss')}
                                className="h-11 w-11 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-lg leading-none shrink-0"
                            >
                                &times;
                            </button>
                        </div>
                    )}

                    {insightsLoading && !hasAnswer && (
                        <p className="rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5 text-sm text-[var(--text-secondary)]" role="status">
                            {t('dashboard.insights.recalculating')}
                        </p>
                    )}

                    {hasAnswer && (
                    <div className="grid gap-2 lg:grid-cols-[1.4fr_1fr]">
                        {/* Top insight */}
                        <InsightCard
                            actionable={!medicationPair(insights.correlations[0])}
                            onClick={() => handleTestCorrelation(insights.correlations[0])}
                            className="group flex flex-col gap-5 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5 sm:p-7 text-left lg:row-span-3"
                        >
                            <span className="label-mono flex items-center gap-2 text-[var(--color-accent)]">
                                <TrendingUp className="h-3.5 w-3.5" suppressHydrationWarning />
                                {t('dashboard.insights.strongest')}
                            </span>
                            <span className="font-display text-2xl sm:text-[1.9rem] font-semibold leading-[1.12] tracking-[-0.03em] text-[var(--text-primary)]">
                                {insights.correlations[0].text}
                            </span>
                            <span className="mt-auto flex flex-wrap items-end justify-between gap-4">
                                <span className="flex gap-6">
                                    <Stat label={t('dashboard.pValue.label')} value={formatP(insights.correlations[0].pValue)} />
                                    <Stat label={t('dashboard.sample.label')} value={t('common.units.days', { count: insights.correlations[0].n })} />
                                </span>
                                <InsightPairLabel actionable={!medicationPair(insights.correlations[0])}>
                                    <FlaskConical className="h-3.5 w-3.5" suppressHydrationWarning />
                                    {pairLabel(insights.correlations[0])}
                                </InsightPairLabel>
                            </span>
                        </InsightCard>

                        {insights.correlations.slice(1, 4).map((corr: DashboardCorrelation, i: number) => (
                            <InsightCard
                                key={i}
                                actionable={!medicationPair(corr)}
                                onClick={() => handleTestCorrelation(corr)}
                                className={cn("group flex flex-col gap-3 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5 text-left", !showAllInsights && "max-sm:hidden")}
                            >
                                <span className="flex items-start justify-between gap-3">
                                    <span className="font-display text-base font-semibold leading-snug tracking-[-0.01em] text-[var(--text-primary)]">{corr.text}</span>
                                    <InsightPairLabel actionable={!medicationPair(corr)} tone="secondary">
                                        {pairLabel(corr)}
                                    </InsightPairLabel>
                                </span>
                                <span className="flex gap-6">
                                    <Stat label={t('dashboard.pValue.label')} value={formatP(corr.pValue)} />
                                    <Stat label={t('dashboard.sample.label')} value={t('common.units.days', { count: corr.n })} />
                                </span>
                            </InsightCard>
                        ))}
                        {!showAllInsights && insights.correlations.length > 1 && (
                            <button
                                type="button"
                                onClick={() => setShowAllInsights(true)}
                                className="label-mono min-h-11 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] px-5 text-left text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:hidden"
                            >
                                {t('dashboard.insights.showMore', { count: Math.min(insights.correlations.length, 4) - 1 })}
                            </button>
                        )}
                    </div>
                    )}
                </section>
            )}

            {/* 01 Daily Check-in: the one thing a returning user opens the app for, and
                the first thing a new one should see. */}
            <section id="daily-checkin" className="scroll-mt-20 space-y-4">
                {habits.length > 0 && <QuickLogBar />}
                {/* Days one, three and seven: a description of what they logged, no statistics. */}
                <FirstWeekCard />
                <TodaysLogWidget />
                {habits.length > 0 && (
                    <div className="flex justify-end">
                        <button
                            type="button"
                            onClick={() => setIsAdHocModalOpen(true)}
                            className="min-h-11 px-2 text-xs font-medium text-[var(--text-secondary)] underline-offset-4 hover:underline hover:text-[var(--color-accent)] transition-colors"
                        >
                            {t('dashboard.checkin.missedDay')}
                        </button>
                    </div>
                )}
                {/* What is still missing for a pattern, in the engine's own terms:
                    paired days for these two variables, not a global day count. */}
                {!hasAnswer && habits.length > 0 && readinessNote && (
                    <p className="px-1 text-xs text-[var(--text-tertiary)]" data-testid="readiness-note">
                        {readinessNote}
                    </p>
                )}
                {/* After three days the rest of each tracker is worth offering. */}
                <MoreQuestionsCard habits={habits} loggingDays={stats?.totalLoggingDays ?? 0} />
            </section>

            <TodayVsAverage />

            {/* Consistency is context, not the goal: kept, but after the statistics. */}
            {habits.length > 0 && stats && (
                <section aria-labelledby="consistency-heading" className="space-y-4">
                    <SectionLabel
                        index={3}
                        id="consistency-heading"
                        aside={(stats.currentStreak ?? 0) > 0 ? <ShareResultButton kind="streak" variant="ghost" showStatus={false} /> : undefined}
                    >
                        {t('dashboard.consistency.title')}
                    </SectionLabel>
                    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                            { label: t('dashboard.consistency.daysCheckedIn'), value: String(stats.totalLoggingDays || 0), tip: t('dashboard.consistency.daysCheckedInTip') },
                            { label: t('dashboard.consistency.todayLabel', { completed: stats.dailyProgress?.completed ?? 0, total: stats.dailyProgress?.total ?? 0 }), value: `${stats.dailyProgress?.percentage || 0}%` },
                            { label: t('dashboard.consistency.weeklyCompletion'), value: `${stats.weeklyCompletion || 0}%`, tip: t('dashboard.consistency.weeklyCompletionTip') },
                            { label: t('dashboard.consistency.thisWeek'), value: `${stats.weeklySummary?.daysActive || 0}/7`, tip: t('dashboard.consistency.thisWeekTip') },
                        ].map(item => (
                            <div key={item.label} className="min-w-0 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] px-4 py-3">
                                <dt className="label-mono flex items-center gap-1">
                                    {item.label}
                                    {item.tip && <InfoTooltip className="max-sm:hidden" text={item.tip} />}
                                </dt>
                                <dd className="mt-1 font-display text-xl font-semibold tabular-nums tracking-tight text-[var(--text-primary)]">{item.value}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            )}

            {habits.length > 0 && (
                <ActivityCalendar
                    className="animate-fade-in"
                    onDayClick={(day) => router.push(`/data?date=${day.date}&openEdit=1`)}
                />
            )}

            {/* Experiment Command Center - Optional advanced execution. It hides itself when
                there is no active experiment, so it is not gated on habits: a user who archived
                a tracker mid-trial still has an experiment to record against. */}
            <ProtocolCommandCenter />
            {/* AI insights come after there is something to explain. With no tracker yet this
                panel is the first thing a new account sees and it cannot do anything, while the
                one action that matters is creating a tracker. */}
            {habits.length > 0 && <AiInsightsPanel />}

            {/* Trackers List */}
            <div className="space-y-6 animate-slide-up">
                {habits.length === 0 ? (
                    <div className="text-center py-12 px-6 bg-[var(--color-bg-card)] rounded-[var(--radius-card)]">
                                                <h2 className="text-3xl font-semibold text-[var(--text-primary)] mb-3">
                            {t('dashboard.empty.title')}
                        </h2>
                        <p className="text-[var(--text-secondary)] mb-8 max-w-sm mx-auto">
                            {t('dashboard.empty.body')}
                        </p>

                        <div className="flex flex-col sm:flex-row gap-3 justify-center">
                            <Button
                                onClick={() => router.push('/habits/new')}
                                size="lg"
                                className=""
                            >
                                {t('dashboard.empty.create')}
                            </Button>
                            <Button
                                variant="outline"
                                onClick={async () => {
                                    try {
                                        await fetch('/api/demo/setup', { method: 'POST' });
                                        refreshHabits();
                                    } catch (e) {
                                        console.error(e);
                                    }
                                }}
                                size="lg"
                            >
                                {t('dashboard.empty.demo')}
                            </Button>
                        </div>

                        <p className="text-xs text-[var(--text-tertiary)] mt-6">
                            {t('dashboard.empty.popular')}
                        </p>
                    </div>
                ) : (
                    <>
                        <SectionLabel index={4}>{t('dashboard.trackers.title')}</SectionLabel>
                        {/* Pending */}
                        {pendingHabits.length > 0 && (
                            <div className="grid gap-4">
                                {pendingHabits.map(habit => (
                                    <HabitCard
                                        key={habit.id}
                                        habit={habit}
                                        isCompleted={false}
                                        onRegister={() => {
                                            document.getElementById('daily-checkin')?.scrollIntoView({
                                                behavior: 'smooth',
                                                block: 'start',
                                            });
                                        }}
                                        onArchive={refreshHabits}
                                    />
                                ))}
                            </div>
                        )}

                        {/* Completed */}
                        {completedHabits.length > 0 && (
                            <div className="pt-8">
                                <h3 className="label-mono mb-4">
                                    {t('dashboard.trackers.completed')}
                                </h3>
                                <div className="grid gap-4">
                                    {completedHabits.map(habit => (
                                        <HabitCard
                                            key={habit.id}
                                            habit={habit}
                                            isCompleted={true}
                                            onRegister={() => { }}
                                            onArchive={refreshHabits}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                    </>
                )}
            </div>

            {/* Ad-Hoc Log Modal */}
            <AdHocLogModal
                isOpen={isAdHocModalOpen}
                onClose={() => setIsAdHocModalOpen(false)}
                onLogComplete={refreshHabits}
            />

            {/* One correlation modal state machine: celebration first, then the Pro sheet. */}
            <Modal
                isOpen={correlationModal !== null}
                onClose={dismissCorrelationModal}
                title={correlationModal === 'celebration' ? t('dashboard.celebrate.title') : t('pro.paywall.correlation.title')}
            >
                <div className="space-y-5 text-center">
                    {correlationModal === 'celebration' && (
                        <>
                            <Sparkles className="mx-auto h-10 w-10 text-[var(--color-accent)]" aria-hidden />
                            <p className="text-[var(--text-secondary)]">
                                {t('dashboard.celebrate.bodyBefore')}<strong>{t('dashboard.celebrate.bodyStrong')}</strong>{t('dashboard.celebrate.bodyAfter')}
                            </p>
                        </>
                    )}
                    {correlationModal === 'paywall' && realCorrelation && (
                        <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-4 text-left">
                            <p className="text-sm font-medium text-[var(--text-primary)]">{realCorrelation.text}</p>
                        </div>
                    )}
                    {correlationModal === 'paywall' ? (
                        <div className="space-y-3 text-center">
                            <p className="text-sm text-[var(--text-secondary)]">{t('pro.paywall.correlation.body')}</p>
                            {paywallTrialDays ? (
                                <p className="text-sm font-medium text-[var(--color-accent)]">
                                    {t('pro.paywall.correlation.trial', { days: paywallTrialDays })}
                                </p>
                            ) : null}
                            <Link
                                href="/pro"
                                onClick={dismissCorrelationModal}
                                className="flex h-11 w-full items-center justify-center rounded-[var(--radius-button)] bg-[var(--color-text-primary)] px-5 text-sm font-semibold text-[var(--color-on-accent)] transition-colors hover:bg-[var(--color-primary-button-hover)]"
                            >
                                {t('pro.paywall.correlation.cta')}
                            </Link>
                            <button
                                type="button"
                                onClick={dismissCorrelationModal}
                                className="text-sm text-[var(--text-secondary)] underline underline-offset-4"
                            >
                                {t('pro.paywall.correlation.skip')}
                            </button>
                        </div>
                    ) : (
                        <Button onClick={dismissCorrelationModal} className="w-full">
                            {t('dashboard.celebrate.cta')}
                        </Button>
                    )}
                    {realCorrelation && (
                        <div className="space-y-2 border-t border-[var(--color-border)] pt-4">
                            <label className="flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 accent-[var(--color-accent)]"
                                    checked={shareIncludeNames}
                                    onChange={(event) => setShareIncludeNames(event.target.checked)}
                                />
                                {t('share.correlation.includeNames')}
                            </label>
                            <ShareResultButton kind="correlation" includeNames={shareIncludeNames} />
                        </div>
                    )}
                </div>
            </Modal>


        </div>
    );
}
