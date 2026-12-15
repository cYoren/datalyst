'use client';

import Link from 'next/link';
import useSWR from 'swr';
import { useEffect, useState, type FormEvent } from 'react';
import { useT } from '@/i18n/client';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useOptionalToast } from '@/components/ui/Toast';
import { DoseHistory } from './dose-history';
import { ScheduleHistory } from './schedule-history';
import { applyPendingDoseRedactionVersion, pendingDoseKey, pendingDoseRedactionSignal, pendingDoseRedactionVersionKey, readPendingDose, redactPendingDoses } from '@/lib/pending-dose-storage';
import { remainingDoseEstimate } from '@/lib/medications';

function parseDecimalInput(raw: string): number | null {
    const normalized = raw.trim().replace(',', '.');
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
}

type RecordData = {
    id: string; substance: string; formulation: string | null; strength: string | null;
    dose: number | null; doseUnit: string | null; route: string | null; schedule: string | null; archived: boolean;
    supplyQuantity: number | null; supplyUnit: string | null; lowSupplyThreshold: number | null;
};
type Fields = { substance: string; formulation: string; strength: string; dose: string; doseUnit: string; route: string; schedule: string; supplyQuantity: string; supplyUnit: string; lowSupplyThreshold: string };
const blank: Fields = { substance: '', formulation: '', strength: '', dose: '', doseUnit: '', route: '', schedule: '', supplyQuantity: '', supplyUnit: '', lowSupplyThreshold: '' };
const fetcher = async (url: string): Promise<{ ownerId: string; consent: boolean; records: RecordData[] }> => {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Request failed');
    const data = await response.json();
    if (typeof data.ownerId !== 'string' || !data.ownerId) throw new Error('Missing account identity');
    return data;
};
const inputClass = 'w-full min-h-11 rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3';
const buttonClass = 'pressable min-h-11 rounded-[var(--radius-card)] px-3 font-medium text-[var(--text-primary)] underline underline-offset-4 disabled:opacity-50';

export default function MedicationsPage() {
    const t = useT();
    const toast = useOptionalToast();
    const { data, error, mutate } = useSWR('/api/medications', fetcher);
    const [fields, setFields] = useState<Fields>(blank);
    const [editing, setEditing] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const [privacyBlocked, setPrivacyBlocked] = useState(false);
    const [pendingDelete, setPendingDelete] = useState<RecordData | null>(null);
    const [refillTarget, setRefillTarget] = useState<RecordData | null>(null);
    const [refillAmount, setRefillAmount] = useState('');
    const [refillError, setRefillError] = useState<string | null>(null);

    const blockForPrivacy = () => { setFields(blank); setEditing(null); setPrivacyBlocked(true); };

    useEffect(() => {
        if (!data || data.consent) return;
        // Only migrate legacy entries for medications confirmed to belong to this account.
        for (const record of data.records) {
            try { readPendingDose(sessionStorage, data.ownerId, record.id); } catch { /* Leave conflicts blocked. */ }
        }
        // A storage failure must immediately hide sensitive interactive state.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        try { redactPendingDoses(sessionStorage, data.ownerId, data.records.map(record => record.id)); } catch { blockForPrivacy(); }
    }, [data]);

    useEffect(() => {
        if (!data) return;
        const applyVersion = () => {
            try {
                if (applyPendingDoseRedactionVersion(localStorage, sessionStorage, data.ownerId, data.records.map(record => record.id))) window.location.reload();
            } catch { blockForPrivacy(); }
        };
        const onStorage = (event: StorageEvent) => {
            if (event.key === pendingDoseRedactionVersionKey(data.ownerId) && event.newValue) { applyVersion(); return; }
            if (event.key !== pendingDoseRedactionSignal || !event.newValue) return;
            try {
                const message = JSON.parse(event.newValue);
                if (message.ownerId !== data.ownerId) return;
            } catch { return; }
            // Only the API-confirmed medication IDs may identify legacy entries.
            try { redactPendingDoses(sessionStorage, data.ownerId, data.records.map(record => record.id)); window.location.reload(); } catch { blockForPrivacy(); }
        };
        const onVisible = () => { if (document.visibilityState === 'visible') applyVersion(); };
        window.addEventListener('storage', onStorage);
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('pageshow', applyVersion);
        applyVersion();
        return () => { window.removeEventListener('storage', onStorage); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('pageshow', applyVersion); };
    }, [data]);

    const send = async (method: 'POST' | 'PATCH', body: unknown) => {
        setBusy(true);
        setFailed(false);
        try {
            const response = await fetch('/api/medications', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            if (!response.ok) throw new Error('Request failed');
            // A confirmed write stays confirmed even if refreshing the list fails.
            void mutate().catch(() => {});
            return true;
        } catch {
            setFailed(true);
            return false;
        } finally {
            setBusy(false);
        }
    };
    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const substance = fields.substance.trim();
        const record = {
            substance,
            formulation: fields.formulation.trim() || null,
            strength: fields.strength.trim() || null,
            dose: parseDecimalInput(fields.dose),
            doseUnit: fields.doseUnit.trim() || null,
            route: fields.route.trim() || null,
            schedule: fields.schedule.trim() || null,
            supplyQuantity: parseDecimalInput(fields.supplyQuantity),
            supplyUnit: fields.supplyUnit.trim() || null,
            lowSupplyThreshold: parseDecimalInput(fields.lowSupplyThreshold),
        };
        if (await send(editing ? 'PATCH' : 'POST', editing ? { action: 'edit', id: editing, record } : record)) {
            toast?.success(t('medications.savedToast', { substance }));
            setFields(blank);
            setEditing(null);
        }
    };
    const edit = (record: RecordData) => {
        setFields({ substance: record.substance, formulation: record.formulation ?? '', strength: record.strength ?? '',
            dose: record.dose?.toString() ?? '', doseUnit: record.doseUnit ?? '', route: record.route ?? '', schedule: record.schedule ?? '',
            supplyQuantity: record.supplyQuantity?.toString() ?? '', supplyUnit: record.supplyUnit ?? '', lowSupplyThreshold: record.lowSupplyThreshold?.toString() ?? '' });
        setEditing(record.id);
    };
    const action = async (record: RecordData, operation: 'archive' | 'restore' | 'delete') => {
        if (await send('PATCH', { id: record.id, action: operation })) {
            if (operation === 'delete') {
                try { if (data?.ownerId) sessionStorage.removeItem(pendingDoseKey(data.ownerId, record.id)); } catch { /* Storage may be disabled. */ }
                toast?.info(t('medications.deletedToast', { substance: record.substance }));
            } else if (operation === 'archive') {
                toast?.info(t('medications.archivedToast', { substance: record.substance }), {
                    duration: 6000,
                    action: {
                        label: t('common.actions.undo'),
                        onClick: () => void action(record, 'restore'),
                    },
                });
            } else {
                toast?.success(t('medications.restoredToast', { substance: record.substance }));
            }
            if (editing === record.id) {
                setEditing(null);
                setFields(blank);
            }
        }
    };
    const submitRefill = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!refillTarget) return;
        const quantity = parseDecimalInput(refillAmount);
        if (quantity === null || quantity <= 0) {
            setRefillError(t('medications.refillInvalid'));
            return;
        }
        setRefillError(null);
        if (await send('PATCH', { id: refillTarget.id, action: 'refill', quantity })) {
            toast?.success(t('medications.refillAdded', { substance: refillTarget.substance }));
            setRefillTarget(null);
            setRefillAmount('');
        }
    };
    const labels: Array<[keyof Fields, string]> = [
        ['substance', 'medications.name'], ['formulation', 'medications.formulation'], ['strength', 'medications.strength'],
        ['dose', 'medications.dose'], ['doseUnit', 'medications.unit'], ['route', 'medications.route'], ['schedule', 'medications.schedule'],
        ['supplyQuantity', 'medications.supplyQuantity'], ['supplyUnit', 'medications.supplyUnit'], ['lowSupplyThreshold', 'medications.lowSupplyThreshold'],
    ];

    if (privacyBlocked) return <main className="mx-auto max-w-3xl space-y-4 pb-20">
        <h1 className="text-3xl font-semibold text-[var(--text-primary)]">{t('medications.title')}</h1>
        <p role="alert">{t('medications.privacyStorageError')}</p>
        <button type="button" className={buttonClass} onClick={() => {
            if (!data) return;
            try {
                const ids = data.records.map(record => record.id);
                redactPendingDoses(sessionStorage, data.ownerId, ids);
                applyPendingDoseRedactionVersion(localStorage, sessionStorage, data.ownerId, ids);
                window.location.reload();
            } catch { /* Keep the warning visible and retry available. */ }
        }}>{t('medications.privacyRetry')}</button>
    </main>;

    return <main className="mx-auto max-w-3xl space-y-6 pb-20">
        <header><h1 className="text-3xl font-semibold text-[var(--text-primary)]">{t('medications.title')}</h1>
            <p className="mt-2 text-[var(--text-secondary)]">{t('medications.description')}</p></header>
        {error && <p role="alert" className="text-[var(--text-primary)]">{t('medications.loadError')}</p>}
        {failed && <p role="alert" className="text-[var(--text-primary)]">{t('medications.saveUnknown')}</p>}
        {!data && !error && <p role="status">{t('medications.loading')}</p>}
        {data?.ownerId && <>
            {!data.consent && <p>{t('medications.consent')} <Link className="underline" href="/settings">{t('medications.settings')}</Link></p>}
            {data.consent && <form onSubmit={save} className="space-y-4 rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] p-4">
                <p className="text-sm text-[var(--text-secondary)]">{t('medications.optional')}</p>
                <div className="grid gap-4 sm:grid-cols-2">{labels.map(([key, label]) => <label key={key} className="space-y-1 text-sm font-medium text-[var(--text-primary)]">
                    <span>{t(label)}</span><input className={inputClass} type={['dose', 'supplyQuantity', 'lowSupplyThreshold'].includes(key) ? 'number' : 'text'}
                        min={['dose', 'supplyQuantity', 'lowSupplyThreshold'].includes(key) ? '0' : undefined} max={['dose', 'supplyQuantity', 'lowSupplyThreshold'].includes(key) ? '1000000000' : undefined}
                        step={['dose', 'supplyQuantity', 'lowSupplyThreshold'].includes(key) ? 'any' : undefined} maxLength={200} required={key === 'substance' || (key === 'dose' && !!fields.doseUnit) || (key === 'doseUnit' && !!fields.dose) || (key === 'supplyQuantity' && !!fields.supplyUnit) || (key === 'supplyUnit' && !!fields.supplyQuantity)}
                        value={fields[key]} onChange={(event) => setFields((current) => ({ ...current, [key]: event.target.value }))} />
                </label>)}</div>
                <button className={buttonClass} disabled={busy} type="submit">{busy ? t('medications.saving') : t(editing ? 'medications.save' : 'medications.add')}</button>
                {editing && <button className={buttonClass} type="button" onClick={() => { setEditing(null); setFields(blank); }}>{t('medications.cancel')}</button>}
            </form>}
            {data.records.length === 0 && <p>{t('medications.empty')}</p>}
            <ul className="space-y-3">{data.records.map((record) => <li key={record.id} className="rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] p-4">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">{record.substance}</h2>
                <p className="text-sm text-[var(--text-secondary)]">{record.archived ? t('medications.archived') : t('medications.active')}</p>
                <dl className="mt-2 space-y-1 text-sm">{labels.slice(1).map(([key, label]) => {
                    const value = record[key];
                    return value == null || value === '' ? null : <div key={key}><dt className="inline font-medium">{t(label)}: </dt><dd className="inline">{value}</dd></div>;
                })}</dl>
                {remainingDoseEstimate(record) !== null && <p className="mt-2 text-sm text-[var(--text-secondary)]">{t('medications.remainingDoses', { count: remainingDoseEstimate(record)! })}</p>}
                {record.supplyQuantity != null && record.lowSupplyThreshold != null && record.supplyQuantity <= record.lowSupplyThreshold && <p role="status" className="mt-2 text-sm text-[var(--text-primary)]">{t('medications.lowSupply')}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                    {data.consent && <button type="button" className={buttonClass} disabled={busy} onClick={() => edit(record)}>{t('medications.edit')}</button>}
                    {(!record.archived || data.consent) && <button type="button" className={buttonClass} disabled={busy} onClick={() => void action(record, record.archived ? 'restore' : 'archive')}>{t(record.archived ? 'medications.restore' : 'medications.archive')}</button>}
                    <button type="button" className={buttonClass} disabled={busy} onClick={() => setPendingDelete(record)}>{t('medications.delete')}</button>
                    {data.consent && record.supplyUnit && <button type="button" className={buttonClass} disabled={busy} onClick={() => { setRefillTarget(record); setRefillAmount(''); setRefillError(null); }}>{t('medications.refill')}</button>}
                </div>
                <ScheduleHistory key={`schedule:${data.ownerId}:${data.consent}`} medicationId={record.id} consent={data.consent} archived={record.archived} />
                <DoseHistory key={`${data.ownerId}:${data.consent}`} ownerId={data.ownerId} medicationId={record.id} consent={data.consent} archived={record.archived} onSupplyChange={() => { void mutate().catch(() => {}); }} />
            </li>)}</ul>
            <ConfirmDialog
                isOpen={pendingDelete !== null}
                title={pendingDelete ? t('medications.deleteTitle', { substance: pendingDelete.substance }) : ''}
                description={t('medications.confirmDelete')}
                confirmLabel={t('medications.deleteAction')}
                cancelLabel={t('medications.cancel')}
                closeLabel={t('common.actions.close')}
                isLoading={busy}
                onCancel={() => setPendingDelete(null)}
                onConfirm={async () => {
                    if (!pendingDelete) return;
                    const target = pendingDelete;
                    setPendingDelete(null);
                    await action(target, 'delete');
                }}
            />
            <Modal
                isOpen={refillTarget !== null}
                onClose={() => { setRefillTarget(null); setRefillError(null); }}
                title={refillTarget ? `${t('medications.refill')} — ${refillTarget.substance}` : t('medications.refill')}
                closeLabel={t('common.actions.close')}
            >
                <form onSubmit={submitRefill} className="space-y-4">
                    <label className="block space-y-1 text-sm font-medium text-[var(--text-primary)]">
                        <span>{t('medications.refillPrompt')}{refillTarget?.supplyUnit ? ` (${refillTarget.supplyUnit})` : ''}</span>
                        <input
                            className={`${inputClass} tabular-nums`}
                            inputMode="decimal"
                            placeholder="30…"
                            autoFocus
                            value={refillAmount}
                            onChange={(event) => { setRefillAmount(event.target.value); setRefillError(null); }}
                        />
                    </label>
                    {refillError && <p role="alert" className="text-sm text-[var(--color-error)]">{refillError}</p>}
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button type="button" variant="outline" onClick={() => { setRefillTarget(null); setRefillError(null); }} disabled={busy}>
                            {t('medications.cancel')}
                        </Button>
                        <Button type="submit" isLoading={busy}>
                            {t('medications.refill')}
                        </Button>
                    </div>
                </form>
            </Modal>
        </>}
    </main>;
}
