'use client';

import Link from 'next/link';
import useSWR from 'swr';
import { useState, type FormEvent } from 'react';
import { useT } from '@/i18n/client';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useOptionalToast } from '@/components/ui/Toast';

type Result = {
    id: string;
    name: string;
    value: string;
    unit: string | null;
    referenceRange: string | null;
    collectedAt: string;
    timeZone: string;
    source: 'RECORDED' | 'IMPORTED' | 'MODELED';
    provenance: string | null;
    notes: string | null;
};
type Fields = Omit<Result, 'id' | 'collectedAt'> & { collectedAt: string };
const blank = (): Fields => ({ name: '', value: '', unit: '', referenceRange: '', collectedAt: new Date().toISOString().slice(0, 16), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', source: 'RECORDED', provenance: '', notes: '' });
const fetcher = async (url: string) => {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Request failed');
    return response.json() as Promise<{ results: Result[] }>;
};
const input = 'min-h-11 w-full rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3';
const button = 'pressable min-h-11 rounded-[var(--radius-card)] px-3 font-medium underline underline-offset-4 disabled:opacity-50';

export default function LabResultsPage() {
    const t = useT();
    const toast = useOptionalToast();
    const { data, error, mutate } = useSWR('/api/lab-results', fetcher);
    const [fields, setFields] = useState<Fields>(blank);
    const [editing, setEditing] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState<'load' | 'save' | 'consent' | null>(null);
    const [pendingDelete, setPendingDelete] = useState<Result | null>(null);

    const send = async (method: 'POST' | 'PATCH', body: unknown) => {
        setBusy(true); setFailure(null);
        try {
            const response = await fetch('/api/lab-results', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            if (response.status === 403) { setFailure('consent'); return false; }
            if (!response.ok) throw new Error('Request failed');
            await mutate();
            return true;
        } catch { setFailure('save'); return false; } finally { setBusy(false); }
    };
    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const name = fields.name.trim();
        const collectedAt = new Date(fields.collectedAt).toISOString();
        const record = { ...fields, name, value: fields.value.trim(), collectedAt, unit: fields.unit?.trim() || null, referenceRange: fields.referenceRange?.trim() || null, provenance: fields.provenance?.trim() || null, notes: fields.notes?.trim() || null };
        if (await send(editing ? 'PATCH' : 'POST', editing ? { action: 'edit', id: editing, record } : record)) {
            toast?.success(t('lab.results.savedToast', { name }));
            setEditing(null);
            setFields(blank());
        }
    };
    const edit = (result: Result) => {
        setEditing(result.id);
        setFields({ ...result, collectedAt: result.collectedAt.slice(0, 16), unit: result.unit ?? '', referenceRange: result.referenceRange ?? '', provenance: result.provenance ?? '', notes: result.notes ?? '' });
    };
    const remove = async (result: Result) => {
        if (await send('PATCH', { action: 'delete', id: result.id })) {
            toast?.info(t('lab.results.deletedToast', { name: result.name }));
        }
    };

    return <main className="mx-auto max-w-3xl space-y-6 pb-20">
        <header>
            <Link href="/lab" className="text-sm underline underline-offset-4">{t('lab.common.backToLab')}</Link>
            <h1 className="mt-3 text-3xl font-semibold text-[var(--text-primary)]">{t('lab.results.title')}</h1>
            <p className="mt-2 text-[var(--text-secondary)]">{t('lab.results.description')}</p>
        </header>
        {(error || failure === 'load') && <p role="alert">{t('lab.results.loadError')}</p>}
        {failure === 'save' && <p role="alert">{t('lab.results.saveError')}</p>}
        {failure === 'consent' && <p role="alert">{t('lab.results.consentError')} <Link className="underline" href="/settings">{t('medications.settings')}</Link></p>}
        <form onSubmit={submit} className="space-y-4 rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] p-4">
            <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1 text-sm font-medium"><span>{t('lab.results.test')}</span><input className={input} required maxLength={200} value={fields.name} onChange={e => setFields({ ...fields, name: e.target.value })} /></label>
                <label className="space-y-1 text-sm font-medium"><span>{t('lab.results.value')}</span><input className={input} required maxLength={200} value={fields.value} onChange={e => setFields({ ...fields, value: e.target.value })} /></label>
                <label className="space-y-1 text-sm font-medium"><span>{t('lab.results.unit')}</span><input className={input} maxLength={50} value={fields.unit ?? ''} onChange={e => setFields({ ...fields, unit: e.target.value })} /></label>
                <label className="space-y-1 text-sm font-medium"><span>{t('lab.results.referenceRange')}</span><input className={input} maxLength={200} value={fields.referenceRange ?? ''} onChange={e => setFields({ ...fields, referenceRange: e.target.value })} /></label>
                <label className="space-y-1 text-sm font-medium"><span>{t('lab.results.collectedAt')}</span><input className={input} required type="datetime-local" value={fields.collectedAt} onChange={e => setFields({ ...fields, collectedAt: e.target.value })} /></label>
                <label className="space-y-1 text-sm font-medium"><span>{t('lab.results.timeZone')}</span><input className={input} required maxLength={100} value={fields.timeZone} onChange={e => setFields({ ...fields, timeZone: e.target.value })} /></label>
                <label className="space-y-1 text-sm font-medium"><span>{t('lab.results.source')}</span><select className={input} value={fields.source} onChange={e => setFields({ ...fields, source: e.target.value as Fields['source'] })}><option value="RECORDED">{t('lab.results.source.recorded')}</option><option value="IMPORTED">{t('lab.results.source.imported')}</option></select></label>
                <label className="space-y-1 text-sm font-medium"><span>{t('lab.results.provenance')}</span><input className={input} maxLength={500} value={fields.provenance ?? ''} onChange={e => setFields({ ...fields, provenance: e.target.value })} /></label>
            </div>
            <label className="block space-y-1 text-sm font-medium"><span>{t('lab.results.notes')}</span><textarea className={`${input} py-2`} rows={3} maxLength={1000} value={fields.notes ?? ''} onChange={e => setFields({ ...fields, notes: e.target.value })} /></label>
            <button className={button} disabled={busy} type="submit">{busy ? t('medications.saving') : t(editing ? 'lab.results.save' : 'lab.results.add')}</button>
            {editing && <button className={button} type="button" onClick={() => { setEditing(null); setFields(blank()); }}>{t('medications.cancel')}</button>}
        </form>
        {!data && !error && <p role="status">{t('medications.loading')}</p>}
        {data?.results.length === 0 && <p>{t('lab.results.empty')}</p>}
        <ul className="space-y-3">{data?.results.map(result => <li key={result.id} className="rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] p-4">
            <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">{result.name}</h2><p>{result.value}{result.unit ? ` ${result.unit}` : ''}</p></div><span className="text-sm text-[var(--text-secondary)]">{t(`lab.results.source.${result.source.toLowerCase()}`)}</span></div>
            <dl className="mt-2 space-y-1 text-sm text-[var(--text-secondary)]"><div><dt className="inline font-medium">{t('lab.results.collectedAt')}: </dt><dd className="inline">{new Date(result.collectedAt).toLocaleString()}</dd></div><div><dt className="inline font-medium">{t('lab.results.timeZone')}: </dt><dd className="inline">{result.timeZone}</dd></div>{result.referenceRange && <div><dt className="inline font-medium">{t('lab.results.referenceRange')}: </dt><dd className="inline">{result.referenceRange}</dd></div>}{result.provenance && <div><dt className="inline font-medium">{t('lab.results.provenance')}: </dt><dd className="inline">{result.provenance}</dd></div>}</dl>
            {result.notes && <p className="mt-2 text-sm">{result.notes}</p>}
            <div className="mt-3 flex gap-3"><button type="button" className={button} onClick={() => edit(result)}>{t('medications.edit')}</button><button type="button" className={button} onClick={() => setPendingDelete(result)}>{t('medications.delete')}</button></div>
        </li>)}</ul>
        <ConfirmDialog
            isOpen={pendingDelete !== null}
            title={pendingDelete ? t('lab.results.deleteTitle', { name: pendingDelete.name }) : ''}
            description={t('lab.results.confirmDelete')}
            confirmLabel={t('lab.results.deleteAction')}
            cancelLabel={t('medications.cancel')}
            closeLabel={t('common.actions.close')}
            isLoading={busy}
            onCancel={() => setPendingDelete(null)}
            onConfirm={async () => {
                if (!pendingDelete) return;
                const target = pendingDelete;
                setPendingDelete(null);
                await remove(target);
            }}
        />
    </main>;
}
