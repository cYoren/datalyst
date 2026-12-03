'use client';

import Link from 'next/link';
import useSWR from 'swr';
import { ArrowRight, Pill } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { fetcher } from '@/lib/hooks';

type Medication = { id: string; name: string; doseUnit: string; halfLifeHours?: number | null; doses: Array<{ id: string; amount: number; takenAt: string }> };

function levelNow(medication: Medication) {
    if (!medication.halfLifeHours) return null;
    return medication.doses.reduce((total, dose) => {
        const elapsedHours = Math.max(0, (Date.now() - new Date(dose.takenAt).getTime()) / 3_600_000);
        return total + dose.amount * Math.pow(0.5, elapsedHours / medication.halfLifeHours!);
    }, 0);
}

export function MedicationDataContext() {
    const { data } = useSWR<Medication[]>('/api/medications', fetcher, { revalidateOnFocus: false });
    if (!data?.length) return null;

    return (
        <Card id="medications" className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
                <div className="rounded-[var(--radius-button)] bg-[var(--color-accent-light)] p-2 text-[var(--color-accent)]"><Pill className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-[var(--text-primary)]">Medication context</h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">Review dose history and estimated levels beside your tracker data.</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Link href="/medications" className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-button)] bg-[var(--color-text-primary)] px-3 text-sm font-medium text-[var(--color-on-accent)]">Medications <ArrowRight className="h-4 w-4" /></Link>
                        <Link href="/timeline" className="inline-flex min-h-11 items-center rounded-[var(--radius-button)] border border-[var(--color-border)] px-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]">Timeline</Link>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-tertiary)]">
                        {data.map((medication) => {
                            const level = levelNow(medication);
                            return <span key={medication.id}>{medication.name} · {level === null ? `${medication.doses.length} doses` : `${level.toFixed(1)} ${medication.doseUnit} estimated now`}</span>;
                        })}
                    </div>
                </div>
            </div>
        </Card>
    );
}
