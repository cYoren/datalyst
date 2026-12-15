'use client';

import React, { useState } from 'react';
import { TrackerIcon } from '@/components/ui/TrackerIcon';
import Link from 'next/link';
import useSWR from 'swr';
import { Card } from '@/components/ui/Card';
import { Button, buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { FlaskConical, Plus, Calendar, TrendingUp, LoaderCircle } from 'lucide-react';
import CorrelationMatrix from '@/components/lab/CorrelationMatrix';
import { useRouter } from 'next/navigation';
import { fetcher } from '@/lib/hooks';
import { connectedAppName } from '@/lib/connected-apps';
import { useT } from '@/i18n/client';

interface Experiment {
    id: string;
    name: string;
    hypothesis: string | null;
    startDate: string;
    endDate: string;
    status: 'PLANNING' | 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
    independent: { id: string; name: string; icon: string; color: string };
    dependent: { id: string; name: string; icon: string; color: string };
}



const statusColors: Record<string, string> = {
    PLANNING: 'bg-[var(--color-amber)]/15 text-[var(--color-amber)]',
    ACTIVE: 'bg-[var(--color-teal)]/15 text-[var(--color-teal)]',
    COMPLETED: 'bg-[var(--color-violet)]/15 text-[var(--color-violet)]',
    ARCHIVED: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)]',
};

const statusLabelKeys: Record<string, string> = {
    PLANNING: 'lab.status.planning',
    ACTIVE: 'lab.status.active',
    COMPLETED: 'lab.status.completed',
    ARCHIVED: 'lab.status.archived',
};

export default function LabPage() {
    const t = useT();
    const { data: experiments, isLoading, error } = useSWR<Experiment[]>('/api/experiments', fetcher, {
        keepPreviousData: true,
        dedupingInterval: 120000,
    });
    // Trackers a connected app measures, so a measured outcome can be the other side of a test
    // (`docs/CONNECTED-APPS.md`, "Lab").
    const { data: habits } = useSWR<{ id: string; name: string; createdByAppId?: string | null; icon: string }[]>('/api/habits', fetcher);
    const habitList = Array.isArray(habits) ? habits : [];
    const measuredTracker = habitList.find((habit) => habit.createdByAppId);
    const measuredApp = connectedAppName(measuredTracker?.createdByAppId);
    // A measured outcome only works as one side of an experiment when the person already has
    // the other side: the form takes tracker ids, and a name would open an empty select.
    const caffeineTracker = habitList.find((habit) => /caffeine|coffee/i.test(habit.name));
    const [statusFilter, setStatusFilter] = useState<string | null>(null);

    const experimentsList = Array.isArray(experiments) ? experiments : [];
    const filteredExperiments = experimentsList.filter(exp => {
        if (statusFilter === null) return exp.status !== 'ARCHIVED';
        return exp.status === statusFilter;
    });

    const activeCount = experimentsList.filter(e => e.status === 'ACTIVE').length;
    const completedCount = experimentsList.filter(e => e.status === 'COMPLETED').length;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div>
                        <h1 className="text-3xl sm:text-[2.6rem] leading-[1.05] font-semibold text-[var(--text-primary)]">{t('lab.page.title')}</h1>
                        <p className="text-sm text-[var(--text-secondary)]">
                            {t('lab.page.subtitle')}
                        </p>
                    </div>
                </div>
                    <div className="flex flex-wrap justify-end gap-2">
                    <Link href="/lab/results" className={cn(buttonVariants({ variant: 'outline' }), "gap-2")}>{t('lab.results.open')}</Link>
                    <Link href="/lab/new" className={cn(buttonVariants(), "gap-2")}>
                    <Plus className="h-4 w-4" />
                    {t('lab.page.newExperiment')}
                    </Link></div>
            </div>

            <Card className="p-4 bg-[var(--color-bg-subtle)] ">
                <p className="text-sm text-[var(--text-secondary)]">
                    {t('lab.page.intro')}
                </p>
            </Card>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="p-4 text-center paper-lift">
                    <div className="text-2xl font-bold font-display text-[var(--color-violet)]">{experimentsList.length}</div>
                    <div className="text-xs font-medium text-[var(--text-tertiary)] mt-1">{t('lab.stats.total')}</div>
                </Card>
                <Card className="p-4 text-center paper-lift">
                    <div className="text-2xl font-bold font-display text-[var(--color-teal)]">{activeCount}</div>
                    <div className="text-xs font-medium text-[var(--text-tertiary)] mt-1">{t('lab.stats.active')}</div>
                </Card>
                <Card className="p-4 text-center paper-lift">
                    <div className="text-2xl font-bold font-display text-[var(--color-violet)]">{completedCount}</div>
                    <div className="text-xs font-medium text-[var(--text-tertiary)] mt-1">{t('lab.stats.completed')}</div>
                </Card>
                <Card className="p-4 text-center cursor-pointer hover:bg-[var(--color-bg-subtle)] paper-lift transition-colors" onClick={() => setStatusFilter(statusFilter === 'ARCHIVED' ? null : 'ARCHIVED')}>
                    <div className="text-2xl font-bold font-display text-[var(--text-secondary)]">
                        {experimentsList.filter(e => e.status === 'ARCHIVED').length}
                    </div>
                    <div className="text-xs font-medium text-[var(--text-tertiary)] mt-1">{t('lab.stats.archived')}</div>
                </Card>
            </div>

            {/* Filter Tabs */}
            <div className="flex gap-2 flex-wrap">
                {['ALL', 'PLANNING', 'ACTIVE', 'COMPLETED'].map(status => (
                    <button
                        key={status}
                        onClick={() => setStatusFilter(status === 'ALL' ? null : status)}
                        className={cn(
                            "px-4 py-2 min-h-[44px] rounded-[var(--radius-card)] text-sm font-medium pressable",
                            (status === 'ALL' && statusFilter === null) || status === statusFilter
                                ? "bg-[var(--color-violet)]/15 text-[var(--color-violet)]"
                                : "bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)]"
                        )}
                    >
                        {status === 'ALL' ? t('lab.filters.all') : t(statusLabelKeys[status])}
                    </button>
                ))}
            </div>

            {/* Experiments List */}
            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <LoaderCircle className="h-8 w-8 animate-spin text-[var(--color-violet)]" />
                </div>
            ) : error ? (
                <Card className="p-8 text-center">
                    <p className="text-[var(--color-coral)]">{t('lab.page.loadError')}</p>
                </Card>
            ) : filteredExperiments.length === 0 ? (
                <div className="space-y-6">
                    <Card className="p-8 text-center  paper-lift">
                        <FlaskConical className="h-12 w-12 mx-auto text-[var(--text-tertiary)] opacity-50 mb-4" />
                        <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2 font-display">
                            {t('lab.empty.title')}
                        </h3>
                        <p className="text-[var(--text-secondary)] mb-6 max-w-md mx-auto">
                            {t('lab.empty.body')}
                        </p>
                        <Link href="/lab/new" className={cn(buttonVariants(), "gap-2")}>
                            <Plus className="h-4 w-4" />
                            {t('lab.empty.create')}
                        </Link>
                    </Card>

                    {/* Popular Starter Experiments */}
                    <div>
                        <h3 className="text-base font-semibold text-[var(--text-primary)] mb-4">
                            {t('lab.popular.title')}
                        </h3>
                        <div className="grid gap-3 md:grid-cols-3">
                            <Card className="p-4 paper-lift hover:border-[var(--color-violet)]/40 hover:bg-[var(--color-violet)]/20 transition-colors cursor-pointer group">
                                <Link href="/lab/new?template=caffeine" className="block">
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className="h-10 w-10 flex items-center justify-center bg-[var(--color-violet)]/15 rounded-[var(--radius-button)]"><TrackerIcon value="coffee" className="h-5 w-5" /></div>
                                        <div>
                                            <div className="font-semibold font-display text-[var(--text-primary)] group-hover:text-[var(--color-violet)] transition-colors">
                                                {t('lab.popular.caffeineTitle')}
                                            </div>
                                            <div className="text-[11px] font-medium text-[var(--text-tertiary)]">{t('common.units.days', { count: 14 })}</div>
                                        </div>
                                    </div>
                                    <p className="text-sm text-[var(--text-secondary)] mt-3">
                                        {t('lab.popular.caffeineBody')}
                                    </p>
                                    {measuredTracker && caffeineTracker && (
                                        <p className="mt-2 text-xs text-[var(--text-tertiary)]">
                                            {t('lab.popular.measuredHint', { app: measuredApp ?? '' })}
                                        </p>
                                    )}
                                </Link>
                            </Card>

                            <Card className="p-4 paper-lift hover:border-[var(--color-violet)]/40 hover:bg-[var(--color-violet)]/20 transition-colors cursor-pointer group">
                                <Link href="/lab/new?template=sleep" className="block">
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className="h-10 w-10 flex items-center justify-center bg-[var(--color-violet)]/15 rounded-[var(--radius-button)]"><TrackerIcon value="moon" className="h-5 w-5" /></div>
                                        <div>
                                            <div className="font-semibold font-display text-[var(--text-primary)] group-hover:text-[var(--color-violet)] transition-colors">
                                                {t('lab.popular.sleepTitle')}
                                            </div>
                                            <div className="text-[11px] font-medium text-[var(--text-tertiary)]">{t('common.units.days', { count: 21 })}</div>
                                        </div>
                                    </div>
                                    <p className="text-sm text-[var(--text-secondary)] mt-3">
                                        {t('lab.popular.sleepBody')}
                                    </p>
                                </Link>
                            </Card>

                            {measuredTracker && caffeineTracker && (
                                <Card className="p-4 paper-lift hover:border-[var(--color-accent)]/40 hover:bg-[var(--color-accent)]/10 transition-colors cursor-pointer group">
                                    <Link href={`/lab/new?independent=${encodeURIComponent(caffeineTracker.id)}&dependent=${encodeURIComponent(measuredTracker.id)}`} className="block">
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className="h-10 w-10 flex items-center justify-center bg-[var(--color-accent)]/15 rounded-[var(--radius-button)]">
                                                <TrackerIcon value={measuredTracker.icon || 'brain'} className="h-5 w-5" />
                                            </div>
                                            <div>
                                                <div className="font-semibold font-display text-[var(--text-primary)] group-hover:text-[var(--color-accent)] transition-colors">
                                                    {t('lab.popular.measuredTitle', { name: measuredTracker.name.replace(/\s*\(.*\)$/, '') })}
                                                </div>
                                                <div className="text-[11px] font-medium text-[var(--text-tertiary)]">{t('common.units.days', { count: 14 })}</div>
                                            </div>
                                        </div>
                                        <p className="text-sm text-[var(--text-secondary)] mt-3">
                                            {t('lab.popular.measuredBody', { app: measuredApp ?? '' })}
                                        </p>
                                    </Link>
                                </Card>
                            )}

                            <Card className="p-4 paper-lift hover:border-[var(--color-teal)]/40 hover:bg-[var(--color-teal)]/20 transition-colors cursor-pointer group">
                                <Link href="/lab/new?template=exercise" className="block">
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className="h-10 w-10 flex items-center justify-center bg-[var(--color-teal)]/15 rounded-[var(--radius-button)]"><TrackerIcon value="activity" className="h-5 w-5" /></div>
                                        <div>
                                            <div className="font-semibold font-display text-[var(--text-primary)] group-hover:text-[var(--color-teal)] transition-colors">
                                                {t('lab.popular.exerciseTitle')}
                                            </div>
                                            <div className="text-[11px] font-medium text-[var(--text-tertiary)]">{t('common.units.days', { count: 14 })}</div>
                                        </div>
                                    </div>
                                    <p className="text-sm text-[var(--text-secondary)] mt-3">
                                        {t('lab.popular.exerciseBody')}
                                    </p>
                                </Link>
                            </Card>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="grid gap-4">
                    {filteredExperiments.map(exp => (
                        <ExperimentCard key={exp.id} experiment={exp} />
                    ))}
                </div>
            )}

            {/* Researcher studies: kept, and at the bottom, because this is not what a
                person tracking a symptom came here for (ROADMAP.md T5). */}
            <Link
                href="/lab/studies"
                className="block rounded-[var(--radius-card)] border border-dashed border-[var(--color-border)] p-4 text-sm transition-colors hover:border-[var(--color-border-hover)]"
            >
                <span className="font-medium text-[var(--text-secondary)]">{t('lab.researcher.title')}</span>
                <span className="block mt-1 text-[var(--text-tertiary)]">
                    {t('lab.researcher.body')}
                </span>
            </Link>

            {/* Correlation Matrix */}
            <Card className="p-6 paper-lift shadow-[var(--shadow-card)]">
                <h2 className="text-lg font-semibold font-display text-[var(--text-primary)] mb-1">
                    {t('lab.correlation.title')}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mb-6">
                    {t('lab.correlation.body')}
                </p>
                <div className="border border-[var(--color-border)] rounded-[var(--radius-card)] overflow-hidden">
                    <CorrelationMatrix />
                </div>
            </Card>
        </div>
    );
}

function ExperimentCard({ experiment }: { experiment: Experiment }) {
    const t = useT();
    const router = useRouter();
    const daysLeft = Math.ceil(
        (new Date(experiment.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    );
    const isEnded = daysLeft < 0;

    return (
        <Card className="p-5 paper-lift pressable cursor-pointer group" onClick={() => router.push(`/lab/${experiment.id}`)}>
            <div className="flex items-start justify-between">
                <div className="flex-1">
                    {/* Status Badge */}
                    <span className={cn(
                        "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold mb-3",
                        statusColors[experiment.status]
                    )}>
                        {t(statusLabelKeys[experiment.status])}
                    </span>

                    {/* Title */}
                    <h3 className="text-lg font-semibold font-display text-[var(--text-primary)] mb-1 group-hover:text-[var(--color-accent)] transition-colors">
                        {experiment.name}
                    </h3>

                    {/* Variables */}
                    <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)] mb-3">
                        <span className="flex items-center gap-1">
                            <TrackerIcon value={experiment.independent.icon} className="inline h-4 w-4 -mt-0.5 mr-1" />{experiment.independent.name}
                        </span>
                        <span className="text-[var(--color-text-tertiary)]">→</span>
                        <span className="flex items-center gap-1">
                            <TrackerIcon value={experiment.dependent.icon} className="inline h-4 w-4 -mt-0.5 mr-1" />{experiment.dependent.name}
                        </span>
                    </div>

                    {/* Hypothesis */}
                    {experiment.hypothesis && (
                        <p className="text-sm text-[var(--text-tertiary)] line-clamp-2 mb-3">
                            &quot;{experiment.hypothesis}&quot;
                        </p>
                    )}

                    {/* Date Range */}
                    <div className="flex items-center gap-4 text-xs text-[var(--text-tertiary)]">
                        <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {experiment.startDate} → {experiment.endDate}
                        </span>
                        {experiment.status === 'ACTIVE' && !isEnded && (
                            <span className="text-[var(--color-teal)] font-medium">
                                {t('lab.card.daysLeft', { count: daysLeft })}
                            </span>
                        )}
                        {experiment.status === 'ACTIVE' && isEnded && (
                            <span className="text-[var(--color-amber)] font-medium">
                                {t('lab.card.ended')}
                            </span>
                        )}
                    </div>
                </div>

                {/* View Results Button */}
                {(experiment.status === 'ACTIVE' || experiment.status === 'COMPLETED') && (
                    <Button variant="ghost" size="sm" className="gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <TrendingUp className="h-4 w-4" />
                        {t('lab.card.results')}
                    </Button>
                )}
            </div>
        </Card>
    );
}
