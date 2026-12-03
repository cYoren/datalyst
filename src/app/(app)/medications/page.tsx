'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { fetcher, useHabits } from '@/lib/hooks';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatAppDate, useTranslations } from '@/lib/i18n';

type Dose = { id: string; amount: number; takenAt: string; note?: string | null };
type Medication = {
    id: string;
    name: string;
    genericName?: string | null;
    halfLifeHours?: number | null;
    halfLifeSource?: string | null;
    doseUnit: string;
    supplyQuantity?: number | null;
    supplyUnit?: string | null;
    doses: Dose[];
    symptomTracker?: { id: string; name: string; entries: Array<{ logicalDate: string; subvariableEntries: Array<{ numericValue: number; rawValue?: string | null }> }> } | null;
    labTracker?: { id: string; name: string; entries: Array<{ logicalDate: string; subvariableEntries: Array<{ numericValue: number; rawValue?: string | null }> }> } | null;
};

function remainingLevel(medication: Medication, now: number) {
    if (!medication.halfLifeHours) return null;
    return medication.doses.reduce((total, dose) => {
        const elapsedHours = Math.max(0, (now - new Date(dose.takenAt).getTime()) / 3_600_000);
        return total + dose.amount * Math.pow(0.5, elapsedHours / medication.halfLifeHours!);
    }, 0);
}

function latestTrackerValue(tracker: Medication['symptomTracker'], noData: string, onDate: (value: string) => string) {
    const entry = tracker?.entries[0];
    const value = entry?.subvariableEntries[0];
    if (!entry || !value) return noData;
    return onDate(`${value.rawValue ?? value.numericValue} · ${formatAppDate(entry.logicalDate)}`);
}

export default function MedicationsPage() {
    const t = useTranslations();
    const { data, error: loadError, mutate } = useSWR<Medication[]>('/api/medications', fetcher);
    const { habits } = useHabits();
    const [showForm, setShowForm] = useState(false);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [name, setName] = useState('');
    const [genericName, setGenericName] = useState('');
    const [halfLifeHours, setHalfLifeHours] = useState('');
    const [doseUnit, setDoseUnit] = useState('mg');
    const [supplyQuantity, setSupplyQuantity] = useState('');
    const [supplyUnit, setSupplyUnit] = useState('tablets');
    const [symptomTrackerId, setSymptomTrackerId] = useState('');
    const [labTrackerId, setLabTrackerId] = useState('');
    const [doseAmount, setDoseAmount] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [now] = useState(() => Date.now());

    const medications = data ?? [];
    const selected = medications.find((medication) => medication.id === selectedId) ?? medications[0];
    const level = selected ? remainingLevel(selected, now) : null;

    const createMedication = async (event: React.FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        const response = await fetch('/api/medications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                genericName: genericName || null,
                halfLifeHours: halfLifeHours ? Number(halfLifeHours) : null,
                doseUnit,
                supplyQuantity: supplyQuantity ? Number(supplyQuantity) : null,
                supplyUnit: supplyUnit || null,
                symptomTrackerId: symptomTrackerId || null,
                labTrackerId: labTrackerId || null,
            }),
        });
        if (!response.ok) setError(t('medications.saveError'));
        else {
            const medication = await response.json() as Medication;
            await mutate();
            setSelectedId(medication.id);
            setName('');
            setGenericName('');
            setHalfLifeHours('');
            setSupplyQuantity('');
            setSymptomTrackerId('');
            setLabTrackerId('');
            setShowForm(false);
        }
        setSaving(false);
    };

    const logDose = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!selected || !doseAmount) return;
        setSaving(true);
        setError(null);
        const response = await fetch(`/api/medications/${selected.id}/doses`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount: Number(doseAmount), takenAt: new Date().toISOString() }),
        });
        if (!response.ok) setError(t('medications.doseError'));
        else {
            setDoseAmount('');
            await mutate();
        }
        setSaving(false);
    };

    return (
        <div className="space-y-8 pb-20">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-3xl font-semibold text-[var(--text-primary)]">{t('medications.title')}</h1>
                    <p className="mt-2 max-w-prose text-[var(--text-secondary)]">{t('medications.description')}</p>
                </div>
                <Button onClick={() => setShowForm((open) => !open)}>{showForm ? t('medications.close') : t('medications.add')}</Button>
            </header>

            {(error || loadError) && <p role="alert" className="text-sm text-[var(--color-error)]">{error || t('medications.loadError')}</p>}

            {showForm && (
                <Card className="p-5 sm:p-6">
                    <form onSubmit={createMedication} className="grid gap-4 sm:grid-cols-2">
                        <label className="text-sm text-[var(--text-secondary)]">{t('medications.name')}<input required value={name} onChange={(event) => setName(event.target.value)} className="mt-1 h-11 w-full rounded-[var(--radius-input)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] px-3 text-base text-[var(--text-primary)]" /></label>
                        <label className="text-sm text-[var(--text-secondary)]">{t('medications.genericName')}<input value={genericName} onChange={(event) => setGenericName(event.target.value)} className="mt-1 h-11 w-full rounded-[var(--radius-input)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] px-3 text-base text-[var(--text-primary)]" /></label>
                        <label className="text-sm text-[var(--text-secondary)]">{t('medications.halfLife')}<input type="number" min="0.01" step="0.01" value={halfLifeHours} onChange={(event) => setHalfLifeHours(event.target.value)} className="mt-1 h-11 w-full rounded-[var(--radius-input)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] px-3 text-base text-[var(--text-primary)]" /></label>
                        <label className="text-sm text-[var(--text-secondary)]">{t('medications.doseUnit')}<input value={doseUnit} onChange={(event) => setDoseUnit(event.target.value)} className="mt-1 h-11 w-full rounded-[var(--radius-input)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] px-3 text-base text-[var(--text-primary)]" /></label>
                        <label className="text-sm text-[var(--text-secondary)]">{t('medications.supplyQuantity')}<input type="number" min="0" step="1" value={supplyQuantity} onChange={(event) => setSupplyQuantity(event.target.value)} className="mt-1 h-11 w-full rounded-[var(--radius-input)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] px-3 text-base text-[var(--text-primary)]" /></label>
                        <label className="text-sm text-[var(--text-secondary)]">{t('medications.supplyUnit')}<input value={supplyUnit} onChange={(event) => setSupplyUnit(event.target.value)} className="mt-1 h-11 w-full rounded-[var(--radius-input)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] px-3 text-base text-[var(--text-primary)]" /></label>
                        <label className="text-sm text-[var(--text-secondary)]">{t('medications.symptomTracker')}<select value={symptomTrackerId} onChange={(event) => setSymptomTrackerId(event.target.value)} className="mt-1 h-11 w-full rounded-[var(--radius-input)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] px-3 text-base text-[var(--text-primary)]"><option value="">{t('medications.chooseLater')}</option>{habits.map((habit) => <option key={habit.id} value={habit.id}>{habit.name}</option>)}</select></label>
                        <label className="text-sm text-[var(--text-secondary)]">{t('medications.labTracker')}<select value={labTrackerId} onChange={(event) => setLabTrackerId(event.target.value)} className="mt-1 h-11 w-full rounded-[var(--radius-input)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] px-3 text-base text-[var(--text-primary)]"><option value="">{t('medications.chooseLater')}</option>{habits.map((habit) => <option key={habit.id} value={habit.id}>{habit.name}</option>)}</select></label>
                        <div className="sm:col-span-2"><Button type="submit" isLoading={saving}>{t('medications.save')}</Button></div>
                    </form>
                </Card>
            )}

            {medications.length === 0 ? (
                <Card className="p-8 text-center"><p className="text-[var(--text-secondary)]">{t('medications.empty')}</p></Card>
            ) : (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
                    <div className="space-y-2">
                        {medications.map((medication) => (
                            <button key={medication.id} type="button" onClick={() => setSelectedId(medication.id)} className={`w-full rounded-[var(--radius-card)] border p-4 text-left ${selected?.id === medication.id ? 'border-[var(--color-accent)] bg-[var(--color-accent-light)]' : 'border-[var(--color-border)] bg-[var(--color-bg-card)]'}`}>
                                <span className="block font-semibold text-[var(--text-primary)]">{medication.name}</span>
                                <span className="mt-1 block text-sm text-[var(--text-secondary)]">{medication.genericName || t('medications.genericMissing')}</span>
                            </button>
                        ))}
                    </div>
                    {selected && (
                        <Card className="p-5 sm:p-6">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                                <div><h2 className="text-xl font-semibold text-[var(--text-primary)]">{selected.name}</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">{selected.halfLifeHours ? t('medications.estimatedHalfLife', { hours: selected.halfLifeHours }) : t('medications.halfLifeMissing')}</p><p className="mt-1 text-xs text-[var(--text-tertiary)]">{selected.supplyQuantity === null || selected.supplyQuantity === undefined ? t('medications.supplyMissing') : t('medications.supplyValue', { value: selected.supplyQuantity, unit: selected.supplyUnit || t('medications.units') })}</p><div className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]"><p>{t('medications.symptomResponse')}: {selected.symptomTracker ? `${selected.symptomTracker.name} · ${latestTrackerValue(selected.symptomTracker, t('medications.noLinkedData'), (value) => value)}` : t('medications.chooseTracker')}</p><p>{t('medications.labs')}: {selected.labTracker ? `${selected.labTracker.name} · ${latestTrackerValue(selected.labTracker, t('medications.noLinkedData'), (value) => value)}` : t('medications.chooseTracker')}</p></div></div>
                                {level !== null && <div className="text-right"><span className="block text-xs text-[var(--text-tertiary)]">{t('medications.estimatedLevel')}</span><strong className="text-2xl tabular-nums text-[var(--text-primary)]">{level.toFixed(1)} {selected.doseUnit}</strong></div>}
                            </div>
                             <form onSubmit={logDose} className="mt-6 flex flex-wrap gap-2"><input required type="number" min="0.01" step="0.01" value={doseAmount} onChange={(event) => setDoseAmount(event.target.value)} placeholder={t('medications.dosePlaceholder', { unit: selected.doseUnit })} className="h-11 min-w-0 flex-1 rounded-[var(--radius-input)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] px-3 text-base text-[var(--text-primary)]" /><Button type="submit" isLoading={saving}>{t('medications.logDose')}</Button></form>
                             <div className="mt-6"><h3 className="font-semibold text-[var(--text-primary)]">{t('medications.recentDoses')}</h3><div className="mt-3 divide-y divide-[var(--color-border)]">{selected.doses.slice(0, 10).map((dose) => <div key={dose.id} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="text-[var(--text-secondary)]">{new Date(dose.takenAt).toLocaleString()}</span><span className="font-medium tabular-nums text-[var(--text-primary)]">{dose.amount} {selected.doseUnit}</span></div>)}{selected.doses.length === 0 && <p className="py-3 text-sm text-[var(--text-tertiary)]">{t('medications.noDoses')}</p>}</div></div>
                        </Card>
                    )}
                </div>
            )}
        </div>
    );
}
