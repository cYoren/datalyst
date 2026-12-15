'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { TrackerIcon } from '@/components/ui/TrackerIcon';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { ReminderControl } from '@/components/ui/ReminderControl';
import { HealthImportControl } from '@/components/ui/HealthImportControl';
import { LoaderCircle, ArrowRight, ArrowLeft, Play, Check } from 'lucide-react';
import {
    getBundlesForFocusArea,
    getTemplateById,
    startSubvariablesFor,
    startTrackersForBundles,
    startTrackerCount,
    MAX_START_TRACKERS,
} from '@/lib/templates';
import { track } from '@/lib/posthog';
import { useT } from '@/i18n/client';

const FOCUS_AREAS = [
    { name: 'Symptoms', icon: 'brain', labelKey: 'onboarding.focus.symptoms.label', hintKey: 'onboarding.focus.symptoms.hint' },
    { name: 'Physical Health', icon: 'dumbbell', labelKey: 'onboarding.focus.physical.label', hintKey: 'onboarding.focus.physical.hint' },
    { name: 'Mental Wellness', icon: 'smile', labelKey: 'onboarding.focus.mental.label', hintKey: 'onboarding.focus.mental.hint' },
    { name: 'Productivity', icon: 'target', labelKey: 'onboarding.focus.productivity.label', hintKey: 'onboarding.focus.productivity.hint' },
    { name: 'Learning', icon: 'book', labelKey: 'onboarding.focus.learning.label', hintKey: 'onboarding.focus.learning.hint' },
    { name: 'Finance', icon: 'wallet', labelKey: 'onboarding.focus.finance.label', hintKey: 'onboarding.focus.finance.hint' },
    { name: 'Habits & Life', icon: 'leaf', labelKey: 'onboarding.focus.habits.label', hintKey: 'onboarding.focus.habits.hint' },
];
const HEALTH_FOCUS = ['Symptoms', 'Physical Health', 'Mental Wellness'];

// Two steps, then straight into the first check-in. The "how it works" slide
// lived here before; the landing page already sells that, and every extra
// screen before the first log loses people.
export default function OnboardingPage() {
    const router = useRouter();
    const t = useT();
    const [focus, setFocus] = useState('');
    const [loading, setLoading] = useState<'start' | 'demo' | null>(null);
    const [error, setError] = useState<{ key: string } | { message: string } | null>(null);
    const [selectedBundles, setSelectedBundles] = useState<Set<string>>(new Set());
    const [healthDataConsent, setHealthDataConsent] = useState(false);
    const [showMoreFocus, setShowMoreFocus] = useState(false);
    // Trackers already created, so a retry after a network failure does not duplicate them.
    const created = useRef(new Set<string>());

    useEffect(() => {
        track('onboarding_started');
    }, []);

    const availableBundles = useMemo(() => getBundlesForFocusArea(focus), [focus]);
    const needsConsent = HEALTH_FOCUS.includes(focus);

    const pickFocus = (name: string) => {
        setFocus(name);
        // Preselect the smallest set, not the first one listed. Symptoms used to open on a
        // five-tracker pack while the page promised two or three, which is the exact effort
        // mismatch that loses people before their first log.
        const smallest = [...getBundlesForFocusArea(name)]
            .sort((a, b) => a.protocolIds.length - b.protocolIds.length)[0];
        setSelectedBundles(new Set(smallest ? [smallest.id] : []));
        window.scrollTo(0, 0);
    };

    const [budgetBlocked, setBudgetBlocked] = useState(false);

    /**
     * Day one asks one question per tracker and holds at most five, across every pack selected
     * — not five per pack (ROADMAP.md W1). Choosing a pack that would overflow is refused here,
     * with a reason, rather than silently creating fourteen trackers.
     */
    const toggleBundle = (bundleId: string) => {
        setBudgetBlocked(false);
        setSelectedBundles(prev => {
            const next = new Set(prev);
            if (next.has(bundleId)) {
                next.delete(bundleId);
                return next;
            }
            const candidate = availableBundles.filter(b => next.has(b.id) || b.id === bundleId);
            if (startTrackerCount(candidate) > MAX_START_TRACKERS) {
                setBudgetBlocked(true);
                return prev;
            }
            next.add(bundleId);
            return next;
        });
    };

    const post = async (url: string, body: unknown, method = 'POST') => {
        const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (!res.ok) throw new Error(`${method} ${url} failed: ${res.status}`);
    };

    const handleComplete = async () => {
        setLoading('start');
        setError(null);
        try {
            // Day one is the smallest set that can answer a question: the symptom
            // plus one question from each trigger (ROADMAP.md W1). The rest of each
            // tracker is offered after the third check-in.
            const bundles = availableBundles.filter(b => selectedBundles.has(b.id));
            for (const { templateId, bundle } of startTrackersForBundles(bundles)) {
                const template = getTemplateById(templateId);
                if (!template || created.current.has(templateId)) continue;
                // One question, always: the tracker's own first one, so a bundle that ran out of
                // budget still leaves a usable tracker instead of an empty one.
                const startSubs = startSubvariablesFor(templateId, bundle);
                const subvariables = (startSubs.length > 0 ? startSubs : [template.subvariables[0]])
                    .filter(Boolean)
                    .slice(0, 1);
                await post('/api/habits', {
                    name: template.name,
                    templateOrigin: template.id,
                    description: template.description,
                    icon: template.icon,
                    color: template.color,
                    subvariables: subvariables.map(sv => ({
                        name: sv.name,
                        type: sv.type,
                        unit: 'unit' in sv ? (sv.unit || undefined) : undefined,
                        order: sv.order,
                        metadata: sv.metadata || {},
                    })),
                });
                created.current.add(templateId);
            }
            // Marked complete last, so a failed tracker create can be retried here.
            await post('/api/user', {
                onboardingCompleted: true,
                ...(healthDataConsent && { healthDataConsent: true }),
            }, 'PATCH');

            track('onboarding_completed', { source: 'templates', trackers: created.current.size });
            router.push('/dashboard');
            router.refresh();
        } catch (err) {
            console.error('Onboarding error:', err);
            setError({ key: 'onboarding.error.setup' });
            setLoading(null);
        }
    };

    const handleDemoSetup = async () => {
        setLoading('demo');
        setError(null);
        try {
            const res = await fetch('/api/demo/setup', { method: 'POST' });
            if (!res.ok) {
                // The server explains why, e.g. an account that already has trackers.
                // Showing its sentence is the whole point of the 409.
                const body = await res.json().catch(() => null);
                setError(body?.error ? { message: body.error } : { key: 'onboarding.error.demo' });
                setLoading(null);
                return;
            }
            track('onboarding_completed', { source: 'sample' });
            router.push('/dashboard');
            router.refresh();
        } catch (err) {
            console.error('Demo setup error:', err);
            setError({ key: 'onboarding.error.demo' });
            setLoading(null);
        }
    };

    const startDisabled = selectedBundles.size === 0 || loading !== null || (needsConsent && !healthDataConsent);
    const focusLabelKey = FOCUS_AREAS.find(area => area.name === focus)?.labelKey;

    return (
        <div className="min-h-dvh bg-[var(--color-bg-page)] sm:flex sm:items-center sm:justify-center sm:pt-[calc(1rem+env(safe-area-inset-top))] sm:pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pl-[calc(1rem+env(safe-area-inset-left))] sm:pr-[calc(1rem+env(safe-area-inset-right))]">
            <div className="flex min-h-dvh w-full flex-col bg-[var(--color-bg-card)] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pt-[calc(env(safe-area-inset-top)+1.5rem)] sm:min-h-0 sm:max-w-lg sm:rounded-[var(--radius-card)] sm:p-8 sm:shadow-[var(--shadow-card)]">
                <div className="mb-6 flex gap-2" aria-hidden>
                    {[1, 2].map(i => (
                        <div key={i} className={`h-1 flex-1 rounded-full ${i === 1 || focus ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-border)]'}`} />
                    ))}
                </div>

                {!focus ? (
                    <div className="animate-fade-in flex flex-1 flex-col">
                        <h1 className="text-2xl font-bold font-display text-[var(--text-primary)] sm:text-3xl">
                            {t('onboarding.focus.title')}
                        </h1>
                        <p className="mt-2 text-[var(--text-secondary)]">
                            {t('onboarding.focus.body')}
                        </p>

                        <div className="mt-6 grid gap-3">
                            {FOCUS_AREAS.filter((opt) => showMoreFocus || HEALTH_FOCUS.includes(opt.name)).map((opt) => (
                                <button
                                    key={opt.name}
                                    onClick={() => pickFocus(opt.name)}
                                    className="flex min-h-[64px] items-center gap-4 rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] px-4 text-left transition-colors hover:ring-1 hover:ring-[var(--color-border-hover)]"
                                >
                                    <TrackerIcon value={opt.icon} className="h-6 w-6 text-[var(--color-accent)]" />
                                    <span className="flex-1">
                                        <span className="block font-semibold text-[var(--text-primary)]">{t(opt.labelKey)}</span>
                                        <span className="block text-sm text-[var(--text-tertiary)]">{t(opt.hintKey)}</span>
                                    </span>
                                    <ArrowRight className="h-4 w-4 text-[var(--text-tertiary)]" />
                                </button>
                            ))}
                            <button
                                type="button"
                                onClick={() => setShowMoreFocus(value => !value)}
                                className="min-h-11 text-sm font-medium text-[var(--text-secondary)] underline underline-offset-4"
                            >
                                {t(showMoreFocus ? 'onboarding.focus.less' : 'onboarding.focus.more')}
                            </button>
                        </div>

                        <div className="mt-auto pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-6 text-center sm:pb-0">
                            <button
                                onClick={handleDemoSetup}
                                disabled={loading !== null}
                                className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--color-accent)]"
                            >
                                {loading === 'demo' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                                {t('onboarding.focus.demo')}
                            </button>
                            {error && <p className="mt-2 text-sm text-[var(--color-error)]" role="alert">{'key' in error ? t(error.key) : error.message}</p>}
                        </div>
                    </div>
                ) : (
                    <div className="animate-fade-in flex flex-1 flex-col">
                        <button
                            onClick={() => setFocus('')}
                            className="-ml-2 mb-2 inline-flex min-h-[44px] w-fit items-center gap-1 px-2 text-sm text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
                        >
                            <ArrowLeft className="h-4 w-4" /> {focusLabelKey ? t(focusLabelKey) : focus}
                        </button>
                        <h1 className="text-2xl font-bold font-display text-[var(--text-primary)] sm:text-3xl">
                            {t('onboarding.pick.title')}
                        </h1>
                        <p className="mt-2 text-[var(--text-secondary)]">
                            {t('onboarding.pick.body')}
                        </p>

                        <div className="mt-6 space-y-3">
                            {availableBundles.map((bundle) => {
                                const isSelected = selectedBundles.has(bundle.id);
                                const protocols = bundle.protocolIds.map(id => getTemplateById(id)).filter(Boolean);
                                return (
                                    <button
                                        key={bundle.id}
                                        onClick={() => toggleBundle(bundle.id)}
                                        aria-pressed={isSelected}
                                        className={`w-full rounded-[var(--radius-card)] p-4 text-left transition-colors ${isSelected
                                            ? 'bg-[var(--color-bg-subtle)] ring-2 ring-[var(--color-accent)]'
                                            : 'bg-[var(--color-bg-subtle)] hover:ring-1 hover:ring-[var(--color-border-hover)]'
                                            }`}
                                    >
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="font-semibold text-[var(--text-primary)]">
                                                <TrackerIcon value={bundle.icon} className="inline h-4 w-4 -mt-0.5 mr-1.5 text-[var(--color-accent)]" />{bundle.name}
                                            </span>
                                            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${isSelected ? 'border-transparent bg-[var(--color-accent)]' : 'border-[var(--color-control-border)]'}`}>
                                                {isSelected && <Check className="h-3.5 w-3.5 text-[var(--color-on-accent)]" />}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-sm text-[var(--text-secondary)]">{bundle.description}</p>
                                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                                            {protocols.map(t => t && (
                                                <span key={t.id} className="text-sm text-[var(--text-secondary)]">
                                                    <TrackerIcon value={t.icon} className="inline h-3.5 w-3.5 -mt-0.5 mr-1" />{t.name}
                                                </span>
                                            ))}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {budgetBlocked && (
                            <p className="mt-3 text-sm text-[var(--color-amber)]" role="status">{t('onboarding.pick.budget', { max: MAX_START_TRACKERS })}</p>
                        )}

                        <details className="mt-6 rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] px-4">
                            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-[var(--text-secondary)]">{t('onboarding.moreOptions')}</summary>
                            <div className="space-y-4 pb-4 pt-2">
                                <ReminderControl />
                                <HealthImportControl hideWhenUnavailable />
                            </div>
                        </details>

                        {needsConsent && (
                            <label className="mt-4 flex items-start gap-3 text-sm text-[var(--text-secondary)]">
                                <input
                                    type="checkbox"
                                    className="mt-0.5 h-5 w-5 shrink-0 rounded border-[var(--color-control-border)] accent-[var(--color-accent)]"
                                    checked={healthDataConsent}
                                    onChange={(event) => setHealthDataConsent(event.target.checked)}
                                />
                                <span>
                                    {t('onboarding.consent.label')}
                                    <span className="mt-1 block text-xs text-[var(--text-tertiary)]">{t('onboarding.consent.hint')}</span>
                                </span>
                            </label>
                        )}

                        <div className="sticky bottom-0 -mx-5 mt-auto bg-[var(--color-bg-card)] px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4 sm:static sm:mx-0 sm:px-0 sm:pb-0">
                            {error && <p className="mb-3 text-sm text-[var(--color-error)]" role="alert">{'key' in error ? t(error.key) : error.message}</p>}
                            <Button onClick={handleComplete} disabled={startDisabled} className="w-full" size="lg">
                                {loading === 'start' ? (
                                    <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> {t('onboarding.actions.starting')}</>
                                ) : selectedBundles.size === 0 ? (
                                    t('onboarding.actions.chooseOne')
                                ) : (
                                    <>{t('onboarding.actions.start')} <ArrowRight className="ml-2 h-4 w-4" /></>
                                )}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
