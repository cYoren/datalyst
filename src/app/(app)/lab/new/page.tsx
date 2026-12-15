'use client';

import React, { useRef, useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { cn } from '@/lib/utils';
import { FlaskConical, ArrowLeft, LoaderCircle, Plus, X, TriangleAlert } from 'lucide-react';
import { InfoTooltip } from '@/components/ui/Tooltip';
import { fetcher } from '@/lib/hooks';
import { conditionLabel, experimentTemplateById } from '@/lib/experiment-templates';
import { getTemplateById } from '@/lib/templates';
import { useT } from '@/i18n/client';

interface Habit {
    id: string;
    name: string;
    icon: string;
    color: string;
}



export default function NewExperimentPage() {
    const t = useT();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { data: habits, isLoading } = useSWR<Habit[]>('/api/habits', fetcher);

    const [name, setName] = useState('');
    const [hypothesis, setHypothesis] = useState('');
    const [independentId, setIndependentId] = useState(searchParams.get('independent') || '');
    const [dependentId, setDependentId] = useState(searchParams.get('dependent') || '');
    const [startDate, setStartDate] = useState(() => {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        return tomorrow.toISOString().split('T')[0];
    });
    const [endDate, setEndDate] = useState(() => {
        const twoWeeks = new Date();
        twoWeeks.setDate(twoWeeks.getDate() + 15);
        return twoWeeks.toISOString().split('T')[0];
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // N=1 Methodology State
    const [type, setType] = useState<'OBSERVATIONAL' | 'RANDOMIZED' | 'BLIND_RCT'>('OBSERVATIONAL');
    const [randomizationType] = useState<'SIMPLE' | 'BLOCKED'>('BLOCKED');
    const [washoutPeriod, setWashoutPeriod] = useState(2);
    const [blockSize, setBlockSize] = useState(4);
    const [isBlind, setIsBlind] = useState(false);
    const [conditions, setConditions] = useState<{ label: string; dose?: number }[]>([
        { label: 'A' }, { label: 'B' },
    ]);

    // Auto-generate name when pre-filled from query params
    // (runs once, when the habits first arrive; adjusting state during render avoids an extra effect pass)
    const [nameSeeded, setNameSeeded] = useState(false);
    if (habits && !nameSeeded) {
        setNameSeeded(true);
        const indParam = searchParams.get('independent');
        const depParam = searchParams.get('dependent');
        if (!name && indParam && depParam) {
            const indHabit = habits.find(h => h.id === indParam);
            const depHabit = habits.find(h => h.id === depParam);
            if (indHabit && depHabit) {
                setName(t('lab.new.autoName', { independent: indHabit.name, dependent: depHabit.name }));
            }
        }
    }

    // Reset blockSize to nearest valid multiple when conditions change
    if (conditions.length > 0 && blockSize % conditions.length !== 0) {
        setBlockSize(conditions.length * 2);
    }

    // Two ways in, one flow (ROADMAP.md A2, A4): a Lab template
    // (`?template=caffeine`) or a pattern's "Test it" (`?independent=…&dependent=…`).
    // Both create what they need, then leave one decision: when to start.
    const template = experimentTemplateById(searchParams.get('template'));
    const [templateStart, setTemplateStart] = useState<'tomorrow' | 'today'>('tomorrow');
    const createdNames = useRef<{ id: string; name: string }[]>([]);
    const [templateError, setTemplateError] = useState<string | null>(null);

    // A pattern links here with two trackers. Two *variables* of the same tracker cannot be
    // split into an experiment at the tracker level, so say that instead of opening a form that
    // can only fail validation.
    const sameTrackerRequest = (() => {
        const indParam = searchParams.get('independent');
        const depParam = searchParams.get('dependent');
        if (!indParam || !depParam || indParam !== depParam) return null;
        const list = Array.isArray(habits) ? habits : [];
        return list.find((h) => h.id === indParam) ?? null;
    })();

    const wantsManualForm = searchParams.get('manual') === '1';

    const quickStart = (() => {
        if (wantsManualForm) return null;
        if (template) return template;
        if (sameTrackerRequest) return null;
        const indParam = searchParams.get('independent');
        const depParam = searchParams.get('dependent');
        const list = Array.isArray(habits) ? habits : [];
        const independent = list.find((h) => h.id === indParam);
        const dependent = list.find((h) => h.id === depParam);
        if (!independent || !dependent) return null;
        return {
            id: 'pattern',
            title: `${independent.name} \u2192 ${dependent.name}`,
            question: t('lab.new.patternQuestion', { independent: independent.name, dependent: dependent.name }),
            independent: { templateId: '', name: independent.name, id: independent.id },
            dependent: { templateId: '', name: dependent.name, id: dependent.id },
            days: 14,
            explanation: t('lab.new.patternExplanation'),
        };
    })();

    const handleStartTemplate = async () => {
        if (!quickStart) return;
        setIsSubmitting(true);
        setTemplateError(null);
        try {
            // Trackers created here are remembered, so a retry after a later failure does not
            // create a second one with the same name.
            const created: string[] = [];
            const ensureTracker = async (ref: { templateId: string; name: string; id?: string }) => {
                if (ref.id) return ref.id;
                const known = [...(Array.isArray(habits) ? habits : []), ...createdNames.current];
                const found = known.find((h: { name: string }) => h.name === ref.name);
                if (found) return (found as { id: string }).id;
                const definition = getTemplateById(ref.templateId);
                if (!definition) throw new Error(t('lab.new.unknownTemplate', { id: ref.templateId }));
                const res = await fetch('/api/habits', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name: definition.name,
                        description: definition.description,
                        icon: definition.icon,
                        color: definition.color,
                        subvariables: definition.subvariables.map((sub) => ({
                            name: sub.name,
                            type: sub.type,
                            unit: 'unit' in sub ? sub.unit || undefined : undefined,
                            order: sub.order,
                            metadata: sub.metadata || {},
                        })),
                    }),
                });
                if (!res.ok) {
                    const data = await res.json().catch(() => ({}));
                    throw new Error(data.error || t('lab.new.createTrackerError', { name: ref.name }));
                }
                const habit = await res.json();
                createdNames.current.push({ id: habit.id, name: habit.name });
                created.push(habit.id);
                return habit.id as string;
            };

            const independentHabitId = await ensureTracker(quickStart.independent);
            const dependentHabitId = await ensureTracker(quickStart.dependent);

            // Calendar arithmetic in UTC only. `setDate` mutates local time while
            // `toISOString` reads UTC, which put the start date a day off for everyone east or
            // west of Greenwich — "Start today" could land in the past.
            const start = new Date();
            if (templateStart === 'tomorrow') start.setUTCDate(start.getUTCDate() + 1);
            const startDate = start.toISOString().slice(0, 10);
            const end = new Date(`${startDate}T00:00:00Z`);
            end.setUTCDate(end.getUTCDate() + quickStart.days - 1);

            const res = await fetch('/api/experiments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: quickStart.question,
                    hypothesis: quickStart.question,
                    independentId: independentHabitId,
                    dependentId: dependentHabitId,
                    startDate,
                    endDate: end.toISOString().slice(0, 10),
                    status: 'ACTIVE',
                    type: 'RANDOMIZED',
                    randomizationType: 'BLOCKED',
                    washoutPeriod: 0,
                    blockSize: 6,
                    isBlind: false,
                    conditions: [
                        { label: conditionLabel(quickStart.independent.name) },
                        // Keep the tracker's own casing: lowercasing mangles non-English names.
                        { label: conditionLabel(`No ${quickStart.independent.name}`) },
                    ],
                }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                // A 400 from the form schema answers { error: 'Validation failed', details }; the
                // sentence that helps is in details, not in the code.
                const detail = data.details?.formErrors?.[0]
                    ?? data.details?.fieldErrors?.dependentId?.[0]
                    ?? data.details?.fieldErrors?.endDate?.[0];
                throw new Error(typeof data.error === 'string' && data.error !== 'Validation failed'
                    ? data.error
                    : detail || t('lab.new.startError'));
            }
            const experiment = await res.json();
            router.push(`/lab/${experiment.id}`);
        } catch (err: unknown) {
            // Be explicit about what exists now: the trackers may have been created before the
            // experiment failed, and a silent half-finished state is worse than a stated one.
            const added = createdNames.current.map((tracker) => tracker.name);
            const message = err instanceof Error ? err.message : t('lab.new.startError');
            setTemplateError(
                added.length > 0
                    ? `${message} (${t('lab.new.trackersCreated', { names: added.join(` ${t('lab.shared.and')} `), count: added.length })})`
                    : message
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError(null);

        // Validate condition labels for non-observational
        if (type !== 'OBSERVATIONAL') {
            const emptyLabels = conditions.some(c => !c.label.trim());
            if (emptyLabels) {
                setError(t('lab.new.conditionLabelsRequired'));
                setIsSubmitting(false);
                return;
            }
        }

        try {
            const res = await fetch('/api/experiments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name,
                    hypothesis: hypothesis || null,
                    independentId,
                    dependentId,
                    startDate,
                    endDate,
                    status: 'PLANNING',
                    type,
                    randomizationType,
                    washoutPeriod,
                    blockSize: type === 'OBSERVATIONAL' ? 4 : blockSize,
                    isBlind: type === 'BLIND_RCT' || isBlind,
                    conditions,
                }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || t('lab.new.createError'));
            }

            router.push('/lab');
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : t('lab.new.createError'));
        } finally {
            setIsSubmitting(false);
        }
    };

    const filteredHabits = Array.isArray(habits) ? habits.filter(h => !h.id.includes('archived')) : [];

    if (sameTrackerRequest) {
        return (
            <div className="max-w-2xl mx-auto space-y-6">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="sm" onClick={() => router.push('/lab')} aria-label={t('lab.common.backToLab')}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <h1 className="text-xl font-bold text-[var(--text-primary)]">{t('lab.new.sameTracker.title')}</h1>
                </div>
                <Card className="p-5 space-y-3">
                    <p className="text-[var(--text-primary)]">
                        {t('lab.new.sameTracker.body1', { name: sameTrackerRequest.name })}
                    </p>
                    <p className="text-sm text-[var(--text-secondary)]">
                        {t('lab.new.sameTracker.body2')}
                    </p>
                    <Link href="/habits/new" className={cn(buttonVariants({ size: 'sm' }), 'inline-flex')}>
                        <Plus className="mr-1.5 h-4 w-4" /> {t('lab.new.sameTracker.create')}
                    </Link>
                </Card>
            </div>
        );
    }

    // One decision: when. Everything else a template needs, it creates.
    if (quickStart) {
        const existing = Array.isArray(habits) ? habits : [];
        const manualParams = new URLSearchParams({ manual: '1' });
        for (const [key, ref] of [['independent', quickStart.independent], ['dependent', quickStart.dependent]] as const) {
            const id = (ref as { id?: string }).id;
            if (id) manualParams.set(key, id);
        }
        const willCreate = [quickStart.independent, quickStart.dependent].filter(
            (ref) => (ref as { id?: string }).id ? false : !existing.some((habit) => habit.name === ref.name)
        );
        return (
            <div className="max-w-2xl mx-auto space-y-6">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="sm" onClick={() => router.push('/lab')} aria-label={t('lab.common.backToLab')}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-[var(--radius-card)] border border-[var(--color-border-hover)] bg-[var(--color-bg-subtle)]">
                            <FlaskConical className="h-5 w-5 text-[var(--color-accent)]" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-[var(--text-primary)]">{quickStart.title}</h1>
                            <p className="text-sm text-[var(--text-secondary)]">{t('common.units.days', { count: quickStart.days })}</p>
                        </div>
                    </div>
                </div>

                <Card className="p-5 space-y-4">
                    <p className="text-[var(--text-primary)]">{quickStart.question}</p>
                    <p className="text-sm text-[var(--text-secondary)]">{quickStart.explanation}</p>
                    <div className="space-y-2 border-t border-[var(--color-border)] pt-4">
                        <p className="label-mono text-[var(--text-tertiary)]">
                            {willCreate.length > 0 ? t('lab.new.addedForYou') : t('lab.new.yourTrackers')}
                        </p>
                        <ul className="space-y-1 text-sm text-[var(--text-primary)]">
                            <li>{quickStart.independent.name} {t('lab.new.whatYouChange')}</li>
                            <li>{quickStart.dependent.name} {t('lab.new.whatYouMeasure')}</li>
                        </ul>
                        {willCreate.length > 0 && (
                            <p className="text-xs text-[var(--text-tertiary)]">
                                {t('lab.new.willCreate', { names: willCreate.map((ref) => ref.name).join(` ${t('lab.shared.and')} `), count: willCreate.length })}
                            </p>
                        )}
                    </div>
                </Card>

                <Card className="p-5 space-y-3">
                    <p className="label-mono text-[var(--text-tertiary)]">{t('lab.new.whenToStart')}</p>
                    <div className="flex gap-2">
                        {(['tomorrow', 'today'] as const).map((choice) => (
                            <button
                                key={choice}
                                type="button"
                                onClick={() => setTemplateStart(choice)}
                                aria-pressed={templateStart === choice}
                                className={cn(
                                    'min-h-11 px-4 rounded-[var(--radius-card)] text-sm transition-colors',
                                    templateStart === choice
                                        ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                                        : 'bg-[var(--color-bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--color-bg-card)]'
                                )}
                            >
                                {choice === 'tomorrow' ? t('lab.new.tomorrow') : t('lab.new.today')}
                            </button>
                        ))}
                    </div>
                    <p className="text-xs text-[var(--text-tertiary)]">
                        {t('lab.new.blockNote')}
                    </p>
                </Card>

                {templateError && <p role="alert" className="text-sm text-[var(--color-error)]">{templateError}</p>}

                <Button onClick={handleStartTemplate} disabled={isSubmitting || isLoading} className="w-full" size="lg">
                    {isSubmitting ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> {t('lab.new.starting')}</> : t('lab.new.start')}
                </Button>
                <p className="text-center text-xs text-[var(--text-tertiary)]">
                    <Link
                        href={`/lab/new?${manualParams.toString()}`}
                        className="underline underline-offset-4 hover:text-[var(--text-secondary)]"
                    >
                        {t('lab.new.manualInstead')}
                    </Link>
                </p>
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="sm" onClick={() => router.back()}>
                    <ArrowLeft className="h-4 w-4" />
                </Button>
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-[var(--radius-card)] border border-[var(--color-border-hover)] bg-[var(--color-bg-subtle)]">
                        <FlaskConical className="h-5 w-5 text-[var(--color-accent)]" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-[var(--text-primary)]">{t('lab.new.title')}</h1>
                        <p className="text-sm text-[var(--text-secondary)]">{t('lab.new.subtitle')}</p>
                    </div>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Experiment Name */}
                <Card className="p-5 space-y-4">
                    <h2 className="font-semibold text-[var(--text-primary)]">{t('lab.new.detailsTitle')}</h2>

                    <div className="space-y-2">
                        <label className="label-mono">
                            {t('lab.new.nameLabel')} <span className="text-[var(--color-coral)]">*</span>
                        </label>
                        <Input
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={t('lab.new.namePlaceholder')}
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="label-mono">
                            {t('lab.new.hypothesisLabel')}
                        </label>
                        <textarea
                            value={hypothesis}
                            onChange={(e) => setHypothesis(e.target.value)}
                            placeholder={t('lab.new.hypothesisPlaceholder')}
                            className="w-full px-3 py-2 rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] text-[var(--text-primary)] focus:bg-[var(--color-control-bg-focus)] resize-none"
                            rows={3}
                        />
                    </div>
                </Card>

                {/* Variables */}
                <Card className="p-5 space-y-4">
                    <h2 className="font-semibold text-[var(--text-primary)] flex items-center gap-1">
                        {t('lab.new.variablesTitle')}
                        <InfoTooltip text={t('lab.new.variablesTooltip')} />
                    </h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                        {t('lab.new.variablesBody')}
                    </p>

                    {isLoading ? (
                        <div className="flex items-center justify-center py-8">
                            <LoaderCircle className="h-6 w-6 animate-spin text-[var(--color-violet)]" />
                        </div>
                    ) : (
                        <div className="grid md:grid-cols-2 gap-4">
                            {/* Independent */}
                            <div className="space-y-2">
                                <label className="label-mono">
                                    {t('lab.new.independentLabel')} <span className="text-[var(--color-coral)]">*</span>
                                </label>
                                <select
                                    value={independentId}
                                    onChange={(e) => setIndependentId(e.target.value)}
                                    className="w-full px-3 py-2.5 rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] text-[var(--text-primary)] focus:bg-[var(--color-control-bg-focus)]"
                                    required
                                >
                                    <option value="">{t('lab.new.selectTracker')}</option>
                                    {filteredHabits.map(habit => (
                                        <option key={habit.id} value={habit.id} disabled={habit.id === dependentId}>
                                            {habit.name}
                                        </option>
                                    ))}
                                </select>
                                <p className="text-xs text-[var(--text-tertiary)]">
                                    {t('lab.new.independentHint')}
                                </p>
                            </div>

                            {/* Dependent */}
                            <div className="space-y-2">
                                <label className="label-mono">
                                    {t('lab.new.dependentLabel')} <span className="text-[var(--color-coral)]">*</span>
                                </label>
                                <select
                                    value={dependentId}
                                    onChange={(e) => setDependentId(e.target.value)}
                                    className="w-full px-3 py-2.5 rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] text-[var(--text-primary)] focus:bg-[var(--color-control-bg-focus)]"
                                    required
                                >
                                    <option value="">{t('lab.new.selectTracker')}</option>
                                    {filteredHabits.map(habit => (
                                        <option key={habit.id} value={habit.id} disabled={habit.id === independentId}>
                                            {habit.name}
                                        </option>
                                    ))}
                                </select>
                                <p className="text-xs text-[var(--text-tertiary)]">
                                    {t('lab.new.dependentHint')}
                                </p>
                            </div>
                        </div>
                    )}
                </Card>

                {/* Methodology Selection */}
                <Card className="p-5 space-y-4">
                    <h2 className="font-semibold text-[var(--text-primary)] flex items-center gap-1">
                        {t('lab.new.methodologyTitle')}
                        <InfoTooltip text={t('lab.new.methodologyTooltip')} />
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <button
                            type="button"
                            onClick={() => {
                                setType('OBSERVATIONAL');
                                setIsBlind(false);
                            }}
                            className={cn(
                                "p-4 rounded-[var(--radius-card)] border text-left pressable relative overflow-hidden",
                                type === 'OBSERVATIONAL'
                                    ? "border-[var(--color-accent)] bg-[var(--color-accent-light)] bg-opacity-20 ring-1 ring-[var(--color-accent)]"
                                    : "border-[var(--color-control-border)] hover:border-[var(--text-tertiary)]"
                            )}
                        >
                            <p className="font-bold text-[var(--text-primary)]">{t('lab.new.observational')}</p>
                            <p className="text-xs text-[var(--text-secondary)] mt-1">{t('lab.new.observationalBody')}</p>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setType('RANDOMIZED');
                                setIsBlind(false);
                            }}
                            className={cn(
                                "p-4 rounded-[var(--radius-card)] border text-left pressable relative overflow-hidden",
                                type === 'RANDOMIZED'
                                    ? "border-[var(--color-accent)] bg-[var(--color-accent-light)] bg-opacity-20 ring-1 ring-[var(--color-accent)]"
                                    : "border-[var(--color-control-border)] hover:border-[var(--text-tertiary)]"
                            )}
                        >
                            <p className="font-bold text-[var(--text-primary)]">{t('lab.new.randomized')}</p>
                            <p className="text-xs text-[var(--text-secondary)] mt-1">{t('lab.new.randomizedBody', { conditions: conditions.map(c => c.label).join('/') })}</p>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setType('BLIND_RCT');
                                setIsBlind(true);
                            }}
                            className={cn(
                                "p-4 rounded-[var(--radius-card)] border text-left pressable relative overflow-hidden",
                                type === 'BLIND_RCT'
                                    ? "border-[var(--color-accent)] bg-[var(--color-accent-light)] bg-opacity-20 ring-1 ring-[var(--color-accent)]"
                                    : "border-[var(--color-control-border)] hover:border-[var(--text-tertiary)]"
                            )}
                        >
                            <p className="font-bold text-[var(--text-primary)]">{t('lab.new.blind')}</p>
                            <p className="text-xs text-[var(--text-secondary)] mt-1">{t('lab.new.blindBody')}</p>
                        </button>
                    </div>

                    {type !== 'OBSERVATIONAL' && (
                        <div className="pt-4 space-y-6 animate-fade-in border-t border-[var(--color-border)] mt-4">
                            {/* Conditions */}
                            <div className="space-y-3">
                                <label className="label-mono flex items-center gap-1">
                                    {t('lab.shared.conditions')}
                                    <InfoTooltip text={t('lab.new.conditionsTooltip')} />
                                </label>
                                <div className="space-y-2">
                                    {conditions.map((cond, idx) => (
                                        <div key={idx} className="flex items-center gap-2">
                                            <Input
                                                value={cond.label}
                                                onChange={(e) => {
                                                    const next = [...conditions];
                                                    next[idx] = { ...next[idx], label: e.target.value };
                                                    setConditions(next);
                                                }}
                                                placeholder={t('lab.shared.condition', { count: idx + 1 })}
                                                className="flex-1"
                                                maxLength={20}
                                            />
                                            <Input
                                                type="number"
                                                value={cond.dose ?? ''}
                                                onChange={(e) => {
                                                    const next = [...conditions];
                                                    next[idx] = { ...next[idx], dose: e.target.value ? Number(e.target.value) : undefined };
                                                    setConditions(next);
                                                }}
                                                placeholder={t('lab.new.dosePlaceholder')}
                                                className="w-32"
                                            />
                                            {conditions.length > 2 && (
                                                <button
                                                    type="button"
                                                    onClick={() => setConditions(conditions.filter((_, i) => i !== idx))}
                                                    className="p-1.5 rounded-md hover:bg-[var(--color-coral)]/10 text-[var(--text-tertiary)] hover:text-[var(--color-coral)] transition-colors"
                                                >
                                                    <X className="h-4 w-4" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                                {conditions.length < 8 && (
                                    <button
                                        type="button"
                                        onClick={() => setConditions([...conditions, { label: '' }])}
                                        className="flex items-center gap-1 text-sm text-[var(--color-accent)] hover:underline"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> {t('lab.new.addCondition')}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {type !== 'OBSERVATIONAL' && (
                        <div className="pt-4 space-y-6 animate-fade-in border-t border-[var(--color-border)] mt-4">
                            <div className="grid md:grid-cols-2 gap-6">
                                {/* Randomization Details */}
                                <div className="space-y-3">
                                    <label className="label-mono flex items-center gap-1">
                                        {t('lab.new.washoutLabel')}
                                        <InfoTooltip text={t('lab.new.washoutTooltip')} />
                                    </label>
                                    <div className="flex items-center gap-4">
                                        <input
                                            type="range"
                                            min="0" max="5"
                                            value={washoutPeriod}
                                            onChange={(e) => setWashoutPeriod(parseInt(e.target.value))}
                                            className="flex-1 accent-[var(--color-accent)]"
                                        />
                                        <span className="text-sm font-bold w-12 text-center bg-[var(--color-bg-subtle)] py-1 rounded-md text-[var(--text-primary)]">
                                            {t('lab.new.washoutDaysSuffix', { count: washoutPeriod })}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label className="label-mono flex items-center gap-1">
                                        {t('lab.new.blockSizeLabel')}
                                        <InfoTooltip text={t('lab.new.blockSizeTooltip')} />
                                    </label>
                                    <select
                                        value={blockSize}
                                        onChange={(e) => setBlockSize(parseInt(e.target.value))}
                                        className="w-full px-3 py-2 rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] text-[var(--text-primary)] focus:bg-[var(--color-control-bg-focus)]"
                                    >
                                        {Array.from({ length: Math.floor(24 / conditions.length) }, (_, i) => {
                                            const val = (i + 1) * conditions.length;
                                            return (
                                                <option key={val} value={val}>
                                                    {t('lab.new.blockOption', { days: val, per: val / conditions.length })}
                                                </option>
                                            );
                                        })}
                                    </select>
                                </div>
                            </div>
                        </div>
                    )}
                </Card>

                {/* Date Range */}
                <Card className="p-5 space-y-4">
                    <h2 className="font-semibold text-[var(--text-primary)]">{t('lab.new.durationTitle')}</h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                        {t('lab.new.durationBody')}
                    </p>

                    <div className="grid md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="label-mono">
                                {t('lab.new.startDate')} <span className="text-[var(--color-coral)]">*</span>
                            </label>
                            <Input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                min={new Date().toISOString().split('T')[0]}
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="label-mono">
                                {t('lab.new.endDate')} <span className="text-[var(--color-coral)]">*</span>
                            </label>
                            <Input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                min={startDate}
                                required
                            />
                        </div>
                    </div>
                </Card>

                {/* Trial Preview (non-observational only) */}
                {type !== 'OBSERVATIONAL' && startDate && endDate && (() => {
                    const totalDays = Math.max(1, Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)) + 1);
                    const nConditions = conditions.length;
                    const blocksCount = Math.floor(totalDays / blockSize);
                    const washoutTransitions = Math.max(0, blocksCount * nConditions - 1);
                    const washoutDays = washoutTransitions * washoutPeriod;
                    const treatmentDays = totalDays - washoutDays;
                    const washoutPct = totalDays > 0 ? (washoutDays / totalDays) * 100 : 0;

                    return (
                        <Card className="p-5 space-y-3">
                            <h2 className="font-semibold text-[var(--text-primary)]">{t('lab.new.previewTitle')}</h2>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                <div>
                                    <div className="text-[var(--text-tertiary)] text-xs">{t('lab.shared.totalDays')}</div>
                                    <div className="font-bold text-[var(--text-primary)]">{totalDays}</div>
                                </div>
                                <div>
                                    <div className="text-[var(--text-tertiary)] text-xs">{t('lab.new.treatmentDays')}</div>
                                    <div className="font-bold text-[var(--text-primary)]">~{Math.max(0, treatmentDays)}</div>
                                </div>
                                <div>
                                    <div className="text-[var(--text-tertiary)] text-xs">{t('lab.new.washoutDaysStat')}</div>
                                    <div className="font-bold text-[var(--text-primary)]">~{washoutDays}</div>
                                </div>
                                <div>
                                    <div className="text-[var(--text-tertiary)] text-xs">{t('lab.shared.conditions')}</div>
                                    <div className="font-bold text-[var(--text-primary)]">{conditions.filter(c => c.label.trim()).map(c => c.label).join(' vs ')}</div>
                                </div>
                            </div>
                            {washoutPct > 40 && (
                                <div className="flex items-center gap-2 p-3 rounded-[var(--radius-card)] bg-[var(--color-amber)]/10 border border-[var(--color-amber)]/40 text-sm text-[var(--color-amber)]">
                                    <TriangleAlert className="h-4 w-4 shrink-0" />
                                    <span>{t('lab.new.washoutWarning', { pct: Math.round(washoutPct) })}</span>
                                </div>
                            )}
                        </Card>
                    );
                })()}

                {/* Error */}
                {error && (
                    <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-coral)]/10 border border-[var(--color-coral)]/40 text-[var(--color-coral)] text-sm">
                        {error}
                    </div>
                )}

                {/* Submit */}
                <div className="flex gap-3">
                    <Button type="button" variant="secondary" onClick={() => router.back()} className="flex-1">
                        {t('common.actions.cancel')}
                    </Button>
                    <Button type="submit" className="flex-1" isLoading={isSubmitting}>
                        {t('lab.new.submit')}
                    </Button>
                </div>
            </form>
        </div>
    );
}
