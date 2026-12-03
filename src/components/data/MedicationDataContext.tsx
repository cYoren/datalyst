'use client';

import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { ArrowRight, Pill } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { fetcher } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';

type Medication = { id: string; name: string; doseUnit: string; halfLifeHours?: number | null; doses: Array<{ id: string; amount: number; takenAt: string }> };

function levelAt(medication: Medication, now: number) {
    if (!medication.halfLifeHours) return null;
    return medication.doses.reduce((total, dose) => {
        const elapsedHours = Math.max(0, (now - new Date(dose.takenAt).getTime()) / 3_600_000);
        return total + dose.amount * Math.pow(0.5, elapsedHours / medication.halfLifeHours!);
    }, 0);
}

export function MedicationDataContext() {
    const t = useTranslations();
    const { data } = useSWR<Medication[]>('/api/medications', fetcher, { revalidateOnFocus: false });
    const [now] = useState(() => Date.now());
    if (!data?.length) return null;

    return (
        <Card id="medications" className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
                <div className="rounded-[var(--radius-button)] bg-[var(--color-accent-light)] p-2 text-[var(--color-accent)]"><Pill className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-[var(--text-primary)]">{t('data.medicationContext')}</h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{t('data.medicationDescription')}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Link href="/medications" className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-button)] bg-[var(--color-text-primary)] px-3 text-sm font-medium text-[var(--color-on-accent)]">{t('data.medications')} <ArrowRight className="h-4 w-4" /></Link>
                        <Link href="/timeline" className="inline-flex min-h-11 items-center rounded-[var(--radius-button)] border border-[var(--color-border)] px-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{t('data.timeline')}</Link>
                        <Link href="/lab" className="inline-flex min-h-11 items-center rounded-[var(--radius-button)] border border-[var(--color-border)] px-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">{t('data.compareLab')}</Link>
                    </div>
                    <div id="levels" className="mt-4 grid gap-2 sm:grid-cols-2">
                        {data.map((medication) => {
                            const level = levelAt(medication, now);
                            return (
                                <div key={medication.id} className="rounded-[var(--radius-input)] bg-[var(--color-bg-subtle)] p-3">
                                    <span className="block text-sm font-medium text-[var(--text-primary)]">{medication.name}</span>
                                    <span className="mt-1 block text-xs text-[var(--text-tertiary)]">
                                        {level === null ? t('data.addHalfLife') : t('data.estimatedNow', { value: level.toFixed(1), unit: medication.doseUnit })}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </Card>
    );
}
