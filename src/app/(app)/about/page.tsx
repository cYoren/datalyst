'use client';

import React from 'react';
import { Card } from '@/components/ui/Card';
import { Brain, ChartLine, Sparkles, FlaskConical, Target, TrendingUp } from 'lucide-react';
import { useT } from '@/i18n/client';

export default function AboutPage() {
    const t = useT();

    return (
        <div className="space-y-10 pb-20 animate-fade-in">
            <header className="space-y-4 text-center max-w-2xl mx-auto">
                <div className="inline-flex items-center justify-center p-3 border border-[var(--color-border-hover)] bg-[var(--color-bg-subtle)] rounded-[var(--radius-card)] mb-4">
                    <FlaskConical className="h-8 w-8 text-[var(--color-accent)]" suppressHydrationWarning />
                </div>
                <h1 className="text-4xl font-bold text-[var(--text-primary)] tracking-tight">
                    {t('about.title')}
                </h1>
                <p className="text-xl text-[var(--text-secondary)] leading-relaxed">
                    {t('about.lede')}
                </p>
            </header>

            {/* Core Philosophy */}
            <Card className="p-6 bg-[var(--color-bg-card)] border-[var(--color-accent)]/20">
                <div className="flex items-start gap-4">
                    <div className="p-2 rounded-[var(--radius-card)] bg-[var(--color-accent)]/10">
                        <Target className="h-6 w-6 text-[var(--color-accent)]" suppressHydrationWarning />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-[var(--text-primary)] mb-2">{t('about.healthFirst.title')}</h2>
                        <p className="text-[var(--text-secondary)]">
                            {t('about.healthFirst.body')}
                        </p>
                    </div>
                </div>
            </Card>

            <div className="grid gap-8 max-w-4xl mx-auto">
                <Card className="p-8 border-l-4 border-l-[var(--color-accent)]">
                    <h2 className="text-2xl font-bold mb-4 flex items-center gap-3">
                        <FlaskConical className="h-6 w-6 text-[var(--color-accent)]" suppressHydrationWarning />
                        {t('about.symptoms.title')}
                    </h2>
                    <p className="text-[var(--text-secondary)] leading-relaxed">
                        {t('about.symptoms.body')}
                    </p>
                </Card>

                <Card className="p-8 border-l-4 border-l-[var(--color-warning)]">
                    <h2 className="text-2xl font-bold mb-4 flex items-center gap-3">
                        <ChartLine className="h-6 w-6 text-[var(--color-warning)]" suppressHydrationWarning />
                        {t('about.correlation.title')}
                    </h2>
                    <p className="text-[var(--text-secondary)] leading-relaxed">
                        {t('about.correlation.bodyBefore')}<strong>{t('about.correlation.bodyStrong')}</strong>{t('about.correlation.bodyAfter')}
                    </p>
                </Card>

                <Card className="p-8 border-l-4 border-l-[var(--color-success)]">
                    <h2 className="text-2xl font-bold mb-4 flex items-center gap-3">
                        <Brain className="h-6 w-6 text-[var(--color-success)]" suppressHydrationWarning />
                        {t('about.trial.title')}
                    </h2>
                    <p className="text-[var(--text-secondary)] leading-relaxed">
                        <strong>{t('about.trial.p1')}</strong>{t('about.trial.p2')}<em>{t('about.trial.em')}</em>{t('about.trial.p4')}<em>{t('about.trial.your')}</em>{t('about.trial.p6')}
                    </p>
                </Card>

                <Card className="p-8 border-l-4 border-l-[var(--color-violet)]">
                    <h2 className="text-2xl font-bold mb-4 flex items-center gap-3">
                        <Sparkles className="h-6 w-6 text-[var(--color-violet)]" suppressHydrationWarning />
                        {t('about.truth.title')}
                    </h2>
                    <p className="text-[var(--text-secondary)] leading-relaxed">
                        {t('about.truth.bodyBefore')}<strong>{t('about.truth.strong')}</strong>{t('about.truth.bodyAfter')}
                    </p>
                </Card>
            </div>

            {/* Correlation vs Causation */}
            <Card className="p-6 bg-[var(--color-amber)]/10 border-[var(--color-amber)]/40 ">
                <h3 className="font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                    {t('about.causation.title')}
                </h3>
                <p className="text-[var(--text-secondary)] text-sm mb-4">
                    {t('about.causation.body1Before')}<em>{t('about.causation.body1Em')}</em>{t('about.causation.body1After')}
                </p>
                <p className="text-[var(--text-secondary)] text-sm">
                    <strong>{t('about.causation.body2Before')}</strong>{t('about.causation.body2After')}
                </p>
            </Card>

            {/* Getting Started */}
            <Card className="p-6 bg-[var(--color-bg-subtle)] border-dashed">
                <h3 className="font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-[var(--color-accent)]" suppressHydrationWarning />
                    {t('about.journey.title')}
                </h3>
                <ol className="space-y-3 text-[var(--text-secondary)]">
                    <li className="flex gap-3">
                        <span className="font-bold text-[var(--color-accent)]">1.</span>
                        <span><strong>{t('about.journey.step1Title')}</strong>{t('about.journey.step1Body')}</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-[var(--color-accent)]">2.</span>
                        <span><strong>{t('about.journey.step2Title')}</strong>{t('about.journey.step2Body')}</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-[var(--color-accent)]">3.</span>
                        <span><strong>{t('about.journey.step3Title')}</strong>{t('about.journey.step3Body')}</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-[var(--color-accent)]">4.</span>
                        <span><strong>{t('about.journey.step4Title')}</strong>{t('about.journey.step4Body')}</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-[var(--color-accent)]">5.</span>
                        <span><strong>{t('about.journey.step5Title')}</strong>{t('about.journey.step5Body')}</span>
                    </li>
                </ol>
            </Card>

            <div className="text-center pt-6">
                <p className="text-[var(--text-tertiary)]">
                    {t('about.quote')}
                </p>
                <p className="text-[var(--text-tertiary)] text-xs mt-4">
                    {t('about.copyright', { year: new Date().getFullYear() })}
                </p>
            </div>
        </div>
    );
}
