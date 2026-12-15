'use client';

import { useState, type FormEvent } from 'react';
import { useT } from '@/i18n/client';
import { medicationScheduleHistory, medicationScheduleVersion, scheduleTimesForDay, type MedicationScheduleVersion } from '@/lib/medication-schedule';

const input = 'w-full min-h-11 rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3';
const button = 'min-h-11 px-3 font-medium underline underline-offset-4 disabled:opacity-50';
const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
type State = { history: MedicationScheduleVersion[]; generation: number };

export function ScheduleHistory({ medicationId, consent, archived }: { medicationId: string; consent: boolean; archived: boolean }) {
    const t = useT();
    const [open, setOpen] = useState(false);
    const [state, setState] = useState<State | null>(null);
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState<'load' | 'uncertain' | 'invalid' | 'consent' | null>(null);
    const [effectiveDate, setEffectiveDate] = useState('');
    const [timeZone, setTimeZone] = useState('');
    const [weekdays, setWeekdays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
    const [times, setTimes] = useState('');
    const [stop, setStop] = useState(false);
    const [previewDate, setPreviewDate] = useState('');
    const [preview, setPreview] = useState<ReturnType<typeof scheduleTimesForDay> | null>(null);

    // Fence before reading: even a request abandoned by a closed or reloaded tab
    // must not arrive after the user has checked the history.
    const recover = async () => {
        setBusy(true); setState(null); setPreview(null);
        try {
            const barrier = await fetch('/api/medications/schedule', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ medicationId }) });
            if (!barrier.ok) throw new Error('Barrier failed');
            const response = await fetch(`/api/medications/schedule?medicationId=${encodeURIComponent(medicationId)}`, { cache: 'no-store' });
            if (!response.ok) throw new Error('Load failed');
            const result = await response.json();
            const parsed = medicationScheduleHistory.safeParse(result.history);
            if (!parsed.success || !Number.isInteger(result.generation) || result.generation < 0) throw new Error('Invalid history');
            setState({ history: parsed.data, generation: result.generation });
            setFailure(null);
        } catch { setFailure('load'); } finally { setBusy(false); }
    };
    const show = () => {
        setOpen(true);
        setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
        void recover();
    };
    const save = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!state || busy || !consent || archived || failure) return;
        const version = { effectiveDate, timeZone, weekdays: stop ? [] : weekdays, times: stop ? [] : times.split(',').map(value => value.trim()).filter(Boolean) };
        if (!medicationScheduleVersion.safeParse(version).success || (!stop && (!version.weekdays.length || !version.times.length)) || !medicationScheduleHistory.safeParse([...state.history, version]).success) {
            setFailure('invalid'); return;
        }
        setBusy(true);
        try {
            const response = await fetch('/api/medications/schedule', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ medicationId, expectedLength: state.history.length, generation: state.generation, version }) });
            if (response.status === 400) { setFailure('invalid'); return; }
            if (response.status === 403) { setFailure('consent'); return; }
            if (!response.ok) { setFailure('uncertain'); return; }
            const result = await response.json();
            const history = medicationScheduleHistory.safeParse(result.history);
            if (!history.success) throw new Error('Invalid history');
            setState({ history: history.data, generation: state.generation });
            setEffectiveDate(''); setPreview(null);
        } catch { setFailure('uncertain'); } finally { setBusy(false); }
    };
    const checkDay = () => {
        try { setPreview(scheduleTimesForDay(state?.history ?? [], previewDate)); }
        catch { setPreview(null); }
    };
    return <section className="mt-3 space-y-3">
        {!open ? <button className={button} type="button" onClick={show}>{t('medications.scheduleShow')}</button> : <>
            <button className={button} type="button" disabled={busy} onClick={() => { setOpen(false); setState(null); setFailure(null); }}>{t('medications.scheduleHide')}</button>
            <p className="text-sm">{t('medications.scheduleNotice')}</p>
            {busy && <p role="status">{t('medications.loading')}</p>}
            {failure && <p role="alert">{t(`medications.scheduleError.${failure}`)}</p>}
            {(failure === 'load' || failure === 'uncertain' || failure === 'consent') && <button className={button} type="button" disabled={busy} onClick={() => void recover()}>{t('medications.scheduleRecover')}</button>}
            {failure === 'invalid' && <button className={button} type="button" onClick={() => setFailure(null)}>{t('medications.scheduleCorrect')}</button>}
            {state && <>
                {state.history.length === 0 ? <p>{t('medications.scheduleEmpty')}</p> : <ol className="space-y-2">{state.history.map(version => <li key={version.effectiveDate} className="text-sm break-words">
                    <span>{version.effectiveDate} · {version.timeZone} · </span>{version.times.length ? <><span>{version.weekdays.map(day => t(`medications.day.${days[day]}`)).join(', ')}</span><span> · {version.times.join(', ')}</span></> : t('medications.scheduleStopped')}
                </li>)}</ol>}
                <div className="space-y-2"><label className="block text-sm">{t('medications.scheduleCheckDay')}<input className={input} type="date" value={previewDate} onChange={event => { setPreviewDate(event.target.value); setPreview(null); }} /></label>
                    <button className={button} type="button" disabled={!previewDate} onClick={checkDay}>{t('medications.scheduleCheck')}</button>
                    {preview && (preview.length ? <ul>{preview.map(item => <li key={item.local} className="break-words">{item.local.slice(11)} · {item.timeZone} · {t(`medications.scheduleResolution.${item.resolution}`)}{item.candidates.length > 1 && ` (${item.candidates.map(candidate => `UTC${candidate.slice(-6)}`).join(', ')})`}</li>)}</ul> : <p>{t('medications.scheduleNoTimes')}</p>)}
                </div>
                {consent && !archived && <form onSubmit={save} className="space-y-3">
                    <h3 className="font-semibold text-[var(--text-primary)]">{t('medications.scheduleChange')}</h3>
                    <p className="text-sm">{t('medications.scheduleDateHelp')}</p>
                    <label className="block text-sm">{t('medications.scheduleEffective')}<input className={input} type="date" required value={effectiveDate} onChange={event => setEffectiveDate(event.target.value)} /></label>
                    <label className="block text-sm">{t('medications.scheduleZone')}<input className={input} required maxLength={100} value={timeZone} onChange={event => setTimeZone(event.target.value)} /></label>
                    <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={stop} onChange={event => setStop(event.target.checked)} />{t('medications.scheduleStop')}</label>
                    {!stop && <><fieldset><legend>{t('medications.scheduleDays')}</legend><div className="flex flex-wrap gap-x-4">{days.map((day, index) => <label key={day} className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={weekdays.includes(index)} onChange={event => setWeekdays(current => event.target.checked ? [...current, index] : current.filter(item => item !== index))} />{t(`medications.day.${day}`)}</label>)}</div></fieldset>
                        <label className="block text-sm">{t('medications.scheduleTimes')}<input className={input} required value={times} onChange={event => setTimes(event.target.value)} placeholder="08:00, 20:00" /></label></>}
                    <button type="submit" className={button} disabled={busy || !!failure}>{t('medications.scheduleSave')}</button>
                </form>}
            </>}
        </>}
    </section>;
}
