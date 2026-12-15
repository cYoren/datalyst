'use client';

import { useState, type FormEvent } from 'react';
import useSWR from 'swr';
import { useT } from '@/i18n/client';
import { doseTimeCandidates } from '@/lib/dose-time';
import { conflictingPendingDoses, pendingDoseKey, readPendingDose, removePendingDoseIfUnchanged } from '@/lib/pending-dose-storage';

type Values = { status: 'taken' | 'skipped' | 'missed'; occurredAt: string; timeZone: string; amount: number | null; unit: string | null };
type Dose = Values & { id: string; revision: number; revisions: Array<Values & { revision: number }> };
const control = 'min-h-11 rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3';
const button = 'min-h-11 px-3 font-medium underline underline-offset-4 disabled:opacity-50';

// API requires the offset corresponding to the recorded time zone, including DST.
function zonedTimestamp(instant: Date, timeZone: string) {
    const formatter = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'longOffset' });
    const parts = formatter.formatToParts(instant);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value ?? '';
    const offset = part('timeZoneName').replace('GMT', '') || '+00:00';
    return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}:${part('second')}.${String(instant.getUTCMilliseconds()).padStart(3, '0')}${offset}`;
}

export function DoseHistory({ ownerId, medicationId, consent, archived, onSupplyChange }: { ownerId: string; medicationId: string; consent: boolean; archived: boolean; onSupplyChange?: () => void }) {
    const t = useT();
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<Dose | null>(null);
    const [status, setStatus] = useState<Values['status']>('taken');
    const [amount, setAmount] = useState('');
    const [unit, setUnit] = useState('');
    const [localTime, setLocalTime] = useState('');
    const [timeZone, setTimeZone] = useState('');
    const [occurrence, setOccurrence] = useState('');
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState<'invalid' | 'consent' | 'conflict' | 'unknown' | 'storage' | 'redacted' | null>(null);
    const [pendingCreate, setPendingCreate] = useState<string | null>(null);
    const [redactedRequestId, setRedactedRequestId] = useState<string | null>(null);
    const [recoveryResult, setRecoveryResult] = useState<'cancelled' | 'recorded' | 'keyless' | null>(null);
    const [recoveryError, setRecoveryError] = useState(false);
    const [conflictingRequests, setConflictingRequests] = useState<Array<{ key: string; raw: string; requestId: string | null }> | null>(null);
    const storageKey = pendingDoseKey(ownerId, medicationId);
    const { data, error, mutate } = useSWR<{ doses: Dose[]; generation: number }>(open ? `/api/medications/doses?medicationId=${encodeURIComponent(medicationId)}` : null, async (url: string) => {
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) throw new Error('Request failed');
        return response.json();
    });
    const reset = () => { setEditing(null); setStatus('taken'); setAmount(''); setUnit(''); setLocalTime(''); setOccurrence(''); setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone); };
    const candidates = localTime && timeZone ? doseTimeCandidates(localTime, timeZone) : [];
    const sendDose = async (method: 'POST' | 'PATCH', body: string) => {
        try {
            // A redaction or replacement may have occurred after this body was captured.
            if (method === 'POST' && sessionStorage.getItem(storageKey) !== body) {
                setPendingCreate(null); setFailure('storage'); return;
            }
            const response = await fetch('/api/medications/doses', { method, headers: { 'Content-Type': 'application/json' }, body });
            if (!response.ok) {
                setFailure(response.status === 403 ? 'consent' : response.status === 409 ? 'conflict' : response.status === 400 ? 'invalid' : 'unknown');
                if (method === 'POST' && response.status === 400) {
                    removePendingDoseIfUnchanged(sessionStorage, storageKey, body);
                    setPendingCreate(null);
                }
                return;
            }
            const saved: Dose = await response.json();
            if (method === 'POST') removePendingDoseIfUnchanged(sessionStorage, storageKey, body);
            await mutate(current => current && ({ ...current, doses: [saved, ...current.doses.filter(item => item.id !== saved.id)] }), { revalidate: false });
            // A recorded dose moves the supply count, so the medication list has to catch up.
            onSupplyChange?.();
            setPendingCreate(null); setFailure(null); reset();
        } catch { setFailure('unknown'); } finally { setBusy(false); }
    };
    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (failure === 'unknown' || failure === 'conflict' || failure === 'consent' || failure === 'storage' || failure === 'redacted' || pendingCreate || busy) return;
        if (!editing && (!data || !Number.isInteger(data.generation))) { setFailure('storage'); return; }
        setBusy(true); setFailure(null);
        try {
            if (localTime && (candidates.length === 0 || (candidates.length > 1 && !candidates.includes(occurrence)))) { setFailure('invalid'); setBusy(false); return; }
            const selected = candidates.length === 1 ? candidates[0] : occurrence;
            const original = editing ? zonedTimestamp(new Date(editing.occurredAt), timeZone) : '';
            const occurredAt = localTime ? (editing && original.slice(0, 16) === localTime && original.slice(-6) === selected.slice(-6) ? original : selected) : zonedTimestamp(new Date(), timeZone);
            const values = { status, occurredAt, timeZone, amount: status === 'taken' && amount ? Number(amount) : null, unit: status === 'taken' && unit.trim() ? unit.trim() : null };
            const body = JSON.stringify(editing ? { id: editing.id, revision: editing.revision, values } : { medicationId, requestId: crypto.randomUUID(), generation: data!.generation, values });
            if (!editing) {
                try { sessionStorage.setItem(storageKey, body); } catch { setFailure('storage'); setBusy(false); return; }
                setPendingCreate(body);
            }
            await sendDose(editing ? 'PATCH' : 'POST', body);
        } catch { setFailure('invalid'); setBusy(false); }
    };
    const refresh = async () => {
        setBusy(true);
        try {
            const response = await fetch(`/api/medications/doses?medicationId=${encodeURIComponent(medicationId)}`, { cache: 'no-store' });
            if (!response.ok) throw new Error('Request failed');
            await mutate(await response.json(), { revalidate: false });
            if (!pendingCreate && failure !== 'redacted' && failure !== 'storage') { reset(); setFailure(null); }
        } catch { if (failure !== 'redacted' && failure !== 'storage') setFailure('unknown'); } finally { setBusy(false); }
    };
    const recoverRedacted = async () => {
        if (!redactedRequestId || busy) return;
        setBusy(true); setRecoveryError(false);
        try {
            const originalMarker = sessionStorage.getItem(storageKey);
            const marker = originalMarker && JSON.parse(originalMarker);
            if (!originalMarker || marker?.redacted !== true || marker.requestId !== redactedRequestId) throw new Error('Pending dose changed');
            const response = await fetch('/api/medications/doses', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ medicationId, requestId: redactedRequestId }) });
            if (!response.ok) throw new Error('Recovery failed');
            const result = await response.json();
            if (result.outcome !== 'recorded' && result.outcome !== 'cancelled') throw new Error('Invalid recovery response');
            const history = await fetch(`/api/medications/doses?medicationId=${encodeURIComponent(medicationId)}`, { cache: 'no-store' });
            if (!history.ok) throw new Error('History unavailable');
            await mutate(await history.json(), { revalidate: false });
            removePendingDoseIfUnchanged(sessionStorage, storageKey, originalMarker);
            setRedactedRequestId(null); setFailure(null); setRecoveryResult(result.outcome); reset();
        } catch { setRecoveryError(true); } finally { setBusy(false); }
    };
    const recoverKeyless = async () => {
        if (busy) return;
        setBusy(true); setRecoveryError(false);
        try {
            const originalMarker = sessionStorage.getItem(storageKey);
            const marker = originalMarker && JSON.parse(originalMarker);
            if (!originalMarker || marker?.redacted !== true || marker.requestId !== undefined) throw new Error('Pending dose changed');
            const barrier = await fetch('/api/medications/doses', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ medicationId }) });
            if (!barrier.ok) throw new Error('Recovery failed');
            const history = await fetch(`/api/medications/doses?medicationId=${encodeURIComponent(medicationId)}`, { cache: 'no-store' });
            if (!history.ok) throw new Error('History unavailable');
            const refreshed = await history.json();
            if (!Number.isInteger(refreshed.generation)) throw new Error('Invalid history');
            await mutate(refreshed, { revalidate: false });
            removePendingDoseIfUnchanged(sessionStorage, storageKey, originalMarker);
            setFailure(null); setRecoveryResult('keyless'); reset();
        } catch { setRecoveryError(true); } finally { setBusy(false); }
    };
    const recoverConflicting = async () => {
        if (!conflictingRequests || busy) return;
        setBusy(true); setRecoveryError(false);
        try {
            let recorded = false;
            for (const { requestId } of conflictingRequests) {
                if (!requestId) continue;
                const response = await fetch('/api/medications/doses', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ medicationId, requestId }) });
                if (!response.ok) throw new Error('Recovery failed');
                const result = await response.json();
                if (result.outcome !== 'recorded' && result.outcome !== 'cancelled') throw new Error('Invalid recovery response');
                recorded ||= result.outcome === 'recorded';
            }
            const keyless = conflictingRequests.some(item => item.requestId === null);
            if (keyless) {
                const barrier = await fetch('/api/medications/doses', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ medicationId }) });
                if (!barrier.ok) throw new Error('Recovery failed');
            }
            const history = await fetch(`/api/medications/doses?medicationId=${encodeURIComponent(medicationId)}`, { cache: 'no-store' });
            if (!history.ok) throw new Error('History unavailable');
            const refreshed = await history.json();
            if (!Number.isInteger(refreshed.generation)) throw new Error('Invalid history');
            await mutate(refreshed, { revalidate: false });
            if (conflictingRequests.some(item => sessionStorage.getItem(item.key) !== item.raw)) throw new Error('Pending data changed');
            for (const item of conflictingRequests) sessionStorage.removeItem(item.key);
            setConflictingRequests(null); setFailure(null); setRecoveryResult(keyless ? 'keyless' : recorded ? 'recorded' : 'cancelled'); reset();
        } catch { setRecoveryError(true); } finally { setBusy(false); }
    };
    const startEdit = (dose: Dose) => {
        const original = zonedTimestamp(new Date(dose.occurredAt), dose.timeZone);
        const local = original.slice(0, 16);
        setEditing(dose); setStatus(dose.status); setAmount(dose.amount?.toString() ?? ''); setUnit(dose.unit ?? '');
        setTimeZone(dose.timeZone); setLocalTime(local);
        setOccurrence(doseTimeCandidates(local, dose.timeZone).find(item => item.slice(-6) === original.slice(-6)) ?? '');
    };
    const display = (dose: Values) => `${t(`medications.doseStatus.${dose.status}`)}${dose.amount === null ? '' : ` · ${dose.amount} ${dose.unit}`} · ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: dose.timeZone }).format(new Date(dose.occurredAt))} (${dose.timeZone})`;
    return <section className="mt-3 border-t border-[var(--color-border)] pt-2">
        <button type="button" className={button} aria-expanded={open} onClick={() => {
            if (!open && !failure) {
                reset();
                try {
                    const conflicts = conflictingPendingDoses(sessionStorage, ownerId, medicationId);
                    if (conflicts) { setConflictingRequests(conflicts); setFailure('storage'); setOpen(true); return; }
                    const stored = readPendingDose(sessionStorage, ownerId, medicationId);
                    if (stored) {
                        const parsed = JSON.parse(stored);
                        if (parsed.redacted === true) { setRedactedRequestId(typeof parsed.requestId === 'string' ? parsed.requestId : null); setFailure('redacted'); setOpen(true); return; }
                        if (parsed.medicationId !== medicationId || typeof parsed.requestId !== 'string' || !parsed.values) throw new Error('Invalid recovery data');
                        setPendingCreate(stored); setFailure('unknown');
                    }
                } catch { setFailure('storage'); }
            }
            setOpen(!open);
        }}>{t(open ? 'medications.hideHistory' : 'medications.showHistory')}</button>
        {open && <div className="space-y-3">
            {error && <div role="alert"><p>{t('medications.doseError')}</p><button type="button" className={button} disabled={busy} onClick={() => void refresh()}>{t('medications.refreshHistory')}</button></div>}
            {failure && <div role="alert"><p>{t(conflictingRequests ? 'medications.conflictingSaves' : `medications.doseFailure.${failure}`)}</p>{failure !== 'invalid' && failure !== 'consent' && failure !== 'storage' && failure !== 'redacted' && <button type="button" className={button} disabled={busy} onClick={() => void refresh()}>{t('medications.refreshHistory')}</button>}</div>}
            {failure === 'redacted' && redactedRequestId && <button type="button" className={button} disabled={busy} onClick={() => void recoverRedacted()}>{t('medications.resolveDose')}</button>}
            {failure === 'redacted' && !redactedRequestId && <button type="button" className={button} disabled={busy} onClick={() => void recoverKeyless()}>{t('medications.resolveDose')}</button>}
            {failure === 'storage' && conflictingRequests && <button type="button" className={button} disabled={busy} onClick={() => void recoverConflicting()}>{t('medications.resolveConflictingDoses')}</button>}
            {recoveryError && <p role="alert">{t('medications.recoveryError')}</p>}
            {recoveryResult && <p role="status">{t(`medications.recovery.${recoveryResult}`)}</p>}
            {failure === 'unknown' && pendingCreate && consent && <button type="button" className={button} disabled={busy} onClick={() => { setBusy(true); void sendDose('POST', pendingCreate); }}>{t('medications.retryDose')}</button>}
            {!data && !error && <p role="status">{t('medications.loading')}</p>}
            {data && data.doses.length === 0 && <p>{t('medications.noDoses')}</p>}
            {data && <ul className="space-y-3">{data.doses.map(dose => <li key={dose.id} className="space-y-1">
                <p>{display(dose)}</p>
                {consent && <button type="button" className={button} disabled={busy || !!failure && failure !== 'invalid'} onClick={() => startEdit(dose)}>{t('medications.correctDose')}</button>}
                {dose.revisions.length > 1 && <details><summary>{t('medications.previousVersions')}</summary><ol className="pl-4">{dose.revisions.map(revision => <li key={revision.revision}>{display(revision)}</li>)}</ol></details>}
            </li>)}</ul>}
            {consent && (!archived || editing) && <form onSubmit={save} className="space-y-3">
                <p>{t(editing ? 'medications.correcting' : 'medications.logNow')}</p>
                <label className="block space-y-1"><span>{t('medications.doseTime')} ({timeZone})</span><input className={`${control} block w-full`} type="datetime-local" required={!!editing} value={localTime} onChange={event => { setLocalTime(event.target.value); setOccurrence(''); }} /></label>
                {localTime && candidates.length === 0 && <p role="alert">{t('medications.invalidDoseTime')}</p>}
                {candidates.length > 1 && <label className="block space-y-1"><span>{t('medications.chooseOccurrence')}</span><select className={`${control} block w-full`} required value={occurrence} onChange={event => setOccurrence(event.target.value)}><option value="">{t('medications.chooseTime')}</option>{candidates.map((candidate, index) => <option key={candidate} value={candidate}>{t(index === 0 ? 'medications.firstOccurrence' : 'medications.secondOccurrence')} (UTC{candidate.slice(-6)})</option>)}</select></label>}
                <label className="block space-y-1"><span>{t('medications.doseStatusLabel')}</span><select className={`${control} block w-full`} value={status} onChange={event => setStatus(event.target.value as Values['status'])}>
                    <option value="taken">{t('medications.doseStatus.taken')}</option><option value="skipped">{t('medications.doseStatus.skipped')}</option><option value="missed">{t('medications.doseStatus.missed')}</option>
                </select></label>
                {status === 'taken' && <div className="grid gap-2 sm:grid-cols-2">
                    <label className="space-y-1"><span>{t('medications.dose')}</span><input className={`${control} block w-full`} type="number" min="0.000001" max="1000000000" step="any" required={!!unit} value={amount} onChange={event => setAmount(event.target.value)} /></label>
                    <label className="space-y-1"><span>{t('medications.unit')}</span><input className={`${control} block w-full`} maxLength={50} required={!!amount} value={unit} onChange={event => setUnit(event.target.value)} /></label>
                </div>}
                <button className={button} disabled={busy || !data || !!error || (!!failure && failure !== 'invalid')} type="submit">{t(editing ? 'medications.saveCorrection' : 'medications.logDose')}</button>
                {editing && <button className={button} type="button" onClick={reset}>{t('medications.cancel')}</button>}
            </form>}
        </div>}
    </section>;
}
