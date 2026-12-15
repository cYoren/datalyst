'use client';

import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { exampleProtocol, type StudyProtocol } from '@/studies/protocol';
import type { studyEvidence } from '@/studies/service';
import { useT } from '@/i18n/client';
import { HashValue } from '@/components/studies/HashValue';
import { StudyStatusBadge } from '@/components/studies/StudyStatusBadge';

export const panel = ' bg-[var(--color-bg-card)] p-5 space-y-4 rounded-[var(--radius-card)]';
export const control = 'border border-[var(--color-control-border,var(--color-border))] bg-[var(--color-control-bg)] text-[var(--text-primary)] rounded-[var(--radius-input)] p-3 w-full';
export const action = 'inline-flex items-center justify-center border border-[var(--color-border-hover)] bg-[var(--color-bg-subtle)] px-4 py-3 text-sm font-medium rounded-[var(--radius-button)] hover:bg-[var(--color-control-bg-hover)] disabled:opacity-50';

export async function studyFetch<T>(url: string, data?: unknown): Promise<T> {
  const response = await fetch(url, data === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Request failed');
  return result;
}

type StudyList = { researcher: { id: string; name: string; status: string }[]; participant: { withdrawnAt: string | null; study: { id: string; name: string; status: string } }[] };
type Evidence = Awaited<ReturnType<typeof studyEvidence>>;

export function StudyWorkspace() {
  const t = useT();
  const statusLabel = (value: string) => ({ DRAFT: t('lab.study.statusDraft'), RECRUITING: t('lab.study.statusRecruiting'), CLOSED: t('lab.study.statusClosed') } as Record<string, string>)[value] ?? value;
  const { data, error } = useSWR<StudyList>('/api/studies', studyFetch);
  return <main className="max-w-4xl mx-auto space-y-6 text-[var(--text-primary)]">
    <Link className="text-sm underline" href="/lab">{t('lab.study.backToLab')}</Link>
    <div><p className="text-xs tracking-widest text-[var(--color-teal,var(--color-accent))]">{t('lab.study.kicker')}</p><h1 className="text-3xl font-semibold mt-2">{t('lab.study.title')}</h1><p className="text-[var(--text-secondary)] mt-3">{t('lab.study.intro')}</p></div>
    <section className={panel}><h2 className="text-xl font-medium">{t('lab.study.workspaceTitle')}</h2>
      {!data && !error && <p role="status">{t('lab.study.loading')}</p>}{error && <p role="alert">{error.message}</p>}
      {data?.researcher.map(study => <Link className="flex flex-wrap justify-between gap-2 border-b border-[var(--color-border)] py-3" key={study.id} href={`/lab/studies/${study.id}`}><span>{study.name}</span><span className="text-xs text-[var(--text-secondary)]">{statusLabel(study.status)}</span></Link>)}
      {data?.researcher.length === 0 && <p className="text-[var(--text-secondary)]">{t('lab.study.empty')}</p>}
      {!!data?.participant.length && <h3 className="font-medium">{t('lab.study.participationTitle')}</h3>}
      {data?.participant.map(({ study, withdrawnAt }) => <Link className="block underline py-2" key={study.id} href={`/lab/studies/${study.id}/participation`}>{study.name}{withdrawnAt ? t('lab.study.withdrawn') : ''}</Link>)}
    </section>
    <StudyCreationForm />
  </main>;
}

export function StudyCreationForm() {
  const t = useT();
  const { mutate } = useSWR<StudyList>('/api/studies', studyFetch);
  const [name, setName] = useState(t('lab.study.defaultName'));
  const [protocol, setProtocol] = useState(() => {
    const start = new Date();
    start.setUTCDate(start.getUTCDate() + 7);
    return JSON.stringify({ ...exampleProtocol, startDate: start.toISOString().slice(0, 10) }, null, 2);
  });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  return <form className={panel} onSubmit={async event => { event.preventDefault(); setBusy(true); setMessage(''); try { const created = await studyFetch<{ id: string }>('/api/studies', { name, protocol: JSON.parse(protocol) }); await mutate(); setMessage(t('lab.study.draftCreated', { id: created.id })); } catch (error) { setMessage(error instanceof Error ? error.message : t('lab.study.createError')); } finally { setBusy(false); } }}>
      <h2 className="text-xl font-medium">{t('lab.study.importTitle')}</h2>
      <p className="text-sm text-[var(--text-secondary)]">{t('lab.study.importBody')}</p>
      <a className="underline text-sm" href="/api/studies/schema" target="_blank" rel="noreferrer">{t('lab.study.schemaLink')}</a>
      <label className="block">{t('lab.study.nameLabel')}<input required maxLength={100} className={`${control} mt-2`} value={name} onChange={event => setName(event.target.value)} /></label>
      <label className="block">{t('lab.study.protocolLabel')}<textarea required className={`${control} mt-2 font-mono text-xs min-h-96`} value={protocol} onChange={event => setProtocol(event.target.value)} spellCheck={false} /></label>
      <p className="text-sm text-[var(--text-secondary)]">{t('lab.study.pilotScope')}</p>
      <button disabled={busy} className={action}>{busy ? t('lab.study.creating') : t('lab.study.create')}</button>{message && <p role="status" className="text-sm break-words">{message}</p>}
    </form>;
}

export function StudyDashboard({ id }: { id: string }) {
  const t = useT();
  const roleLabel = (value: string) => ({ OWNER: t('lab.study.roleOwner'), ANALYST: t('lab.study.roleAnalyst'), PARTICIPANT: t('lab.study.roleParticipant') } as Record<string, string>)[value] ?? value;
  const { data, error, mutate } = useSWR<Evidence>(`/api/studies/${id}`, studyFetch);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [analystId, setAnalystId] = useState('');
  const [memberAction, setMemberAction] = useState<'grant' | 'revoke'>('grant');
  if (error?.message === 'Evidence export for v2 studies is handled by the research host') return <ResearchPublicationStatus id={id} />;
  if (error) return <p role="alert">{error.message}</p>;
  if (!data) return <p role="status">{t('lab.study.loadingStudy')}</p>;
  const change = async (value: 'recruit' | 'close') => { setBusy(true); try { await studyFetch(`/api/studies/${id}`, { action: value }); await mutate(); } catch (error) { setMessage(error instanceof Error ? error.message : t('lab.study.updateFailed')); } finally { setBusy(false); } };
  return <main className="max-w-4xl mx-auto space-y-6 text-[var(--text-primary)]"><Link className="underline text-sm" href="/lab/studies">{t('lab.study.backToStudies')}</Link>
    <header className="space-y-2"><div className="flex flex-wrap items-center gap-2"><StudyStatusBadge status={data.study.status} /><span className="text-xs text-[var(--text-secondary)]">{roleLabel(data.role)}</span></div><h1 className="text-3xl font-semibold mt-2">{data.study.name}</h1><p className="mt-3 text-[var(--text-secondary)]">{data.study.protocol.hypothesis}</p></header>
    <section className={panel}><h2 className="text-xl">{t('lab.study.protocolTitle')}</h2><p className="text-sm">{data.study.protocol.startDate} · {t('common.units.days', { count: data.study.protocol.durationDays })} · {data.study.protocol.outcome.name} ({data.study.protocol.outcome.unit})</p>
      <HashValue label={t('studiesSetup.protocolHashLabel')} value={data.study.protocolHash} />
      <a className={`${action} mr-2`} href={`/api/studies/${id}/protocol`} target="_blank" rel="noreferrer">{t('lab.study.reviewProtocol')}</a>
      {data.role === 'OWNER' && data.study.status === 'DRAFT' && <button disabled={busy} className={action} onClick={() => change('recruit')}>{t('lab.study.approve')}</button>}
      {data.role === 'OWNER' && data.study.status === 'RECRUITING' && <><p className="text-sm break-all">{t('lab.study.invitation')} <Link className="underline" href={`/join/${data.joinCode}`}>/join/{data.joinCode}</Link></p><button disabled={busy} className={action} onClick={() => change('close')}>{t('lab.study.closeRecruitment')}</button></>}
      {data.role === 'OWNER' && <form className="space-y-2 border-t border-[var(--color-border)] pt-4" onSubmit={async event => { event.preventDefault(); setBusy(true); try { await studyFetch(`/api/studies/${id}/members`, { userId: analystId, action: memberAction }); setMessage(memberAction === 'grant' ? t('lab.study.memberAdded') : t('lab.study.memberRevoked')); setAnalystId(''); } catch (error) { setMessage(error instanceof Error ? error.message : t('lab.study.memberError')); } finally { setBusy(false); } }}><label className="block text-sm">{t('lab.study.memberId')}<input className={`${control} mt-2`} required value={analystId} onChange={event => setAnalystId(event.target.value)} /></label><label className="block text-sm">{t('lab.study.accessChange')}<select className={`${control} mt-2`} value={memberAction} onChange={event => setMemberAction(event.target.value as 'grant' | 'revoke')}><option value="grant">{t('lab.study.grant')}</option><option value="revoke">{t('lab.study.revoke')}</option></select></label><button className={action} disabled={busy}>{t('lab.study.updateAccess')}</button></form>}
      {message && <p role="status">{message}</p>}
    </section>
    <section className={panel}><h2 className="text-xl">{t('lab.study.progressTitle')}</h2><p className="text-sm text-[var(--text-secondary)]">{t('lab.study.participants', { count: data.participants.length })} · {t('lab.study.observedDays', { count: data.rows.length })} · {t('lab.study.invalidDays', { count: data.invalidDays })}. {t('lab.study.progressNote')}</p>
      {data.participants.map(participant => <div key={participant.participant} className="flex flex-wrap justify-between gap-2 border-t border-[var(--color-border)] py-3 text-sm"><span className="font-mono break-all">{participant.participant}</span><span>{t('lab.study.daysRatio', { observed: participant.observedDays, expected: participant.expectedDays })}</span></div>)}
      {!data.participants.length && <p className="text-sm">{t('lab.study.noParticipants')}</p>}
    </section>
    <section className={panel}><h2 className="text-xl">{t('lab.study.pooledTitle')}</h2>{data.metaAnalysis ? <p className="text-lg">B − A: {data.metaAnalysis.effect.toFixed(3)} {data.study.protocol.outcome.unit}<br /><span className="text-sm">95% interval [{data.metaAnalysis.ci95.map(value => value.toFixed(3)).join(', ')}] · k={data.metaAnalysis.k} · I²={data.metaAnalysis.iSquared.toFixed(1)}%</span></p> : <p className="text-sm">{t('lab.study.pooledBody')}</p>}
      <p className="text-sm text-[var(--text-secondary)]">{data.limitations}</p>{data.excluded.map(item => <p className="text-sm" key={item.participant}>{item.participant}: {item.reason}</p>)}
    </section>
    <section className={panel}><h2 className="text-xl">{t('lab.study.evidenceTitle')}</h2><p className="text-sm text-[var(--text-secondary)]">{t('lab.study.evidenceBody')}</p><div className="flex flex-wrap gap-3"><a className={action} href={`/api/studies/${id}/export`}>{t('lab.study.exportJson')}</a><a className={action} href={`/api/studies/${id}/export?format=csv`}>{t('lab.study.exportCsv')}</a></div></section>
  </main>;
}

function ResearchPublicationStatus({ id }: { id: string }) {
  const t = useT();
  const { data, error, mutate } = useSWR<{ status: string; role: string; pausedAt: string | null; pauseReason: string | null; sponsorApprovedAt: string | null; teamReady?: boolean; joinCode?: string }>(`/api/studies/${id}/publish-status`, studyFetch, { dedupingInterval: 0, focusThrottleInterval: 0, keepPreviousData: false });
  const { data: studies, error: studiesError } = useSWR<StudyList>('/api/studies', studyFetch);
  const studyName = !studiesError ? studies?.researcher.find(study => study.id === id)?.name : undefined;
  const [confirmClose, setConfirmClose] = useState<'LOCKED' | 'RECRUITING' | 'COLLECTING' | null>(null);
  const [closing, setClosing] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [closeError, setCloseError] = useState(false);
  const [confirmLock, setConfirmLock] = useState<'request' | 'approve' | null>(null);
  const [lockError, setLockError] = useState(false);
  const [teamReady, setTeamReady] = useState(false);
  const closingCollection = data?.status === 'COLLECTING';
  const openingEnrolment = data?.status === 'LOCKED';
  const canOpenEnrolment = data?.role === 'COORDINATOR';
  const canCloseEnrolment = data?.role === 'OWNER' || data?.role === 'COORDINATOR';
  const canCloseCollection = data?.role === 'OWNER';
  const canStop = data?.role === 'OWNER';
  const canRecordDeviation = data?.role === 'OWNER' || data?.role === 'COORDINATOR';
  const effectiveTeamReady = Boolean(data?.teamReady) || teamReady;
  const lockAction = data?.status === 'DRAFT' && data.role === 'OWNER' && effectiveTeamReady ? 'request' : data?.status === 'AWAITING_APPROVAL' && data.role === 'SPONSOR' ? 'approve' : null;
  const condition = `${data?.status ?? ''}:${data?.pausedAt ?? ''}:${data?.sponsorApprovedAt ?? ''}:${Boolean(error)}`;
  const [previousCondition, setPreviousCondition] = useState(condition);
  if (condition !== previousCondition) {
    setPreviousCondition(condition);
    setConfirmClose(null);
  }
  return <main className="mx-auto max-w-4xl space-y-6 text-[var(--text-primary)]">
    <Link className="underline text-sm" href="/lab/studies">{t('lab.study.backToStudies')}</Link>
    <h1 className="text-3xl font-semibold break-words">{studyName ?? t('studiesSetup.publicationTitle')}</h1>
    {!studies && !studiesError && <p role="status">{t('studiesSetup.loading')}</p>}
    {(studiesError || (studies && !studyName)) && <p role="alert">{t('studiesSetup.studyIdentityUnavailable')}</p>}
    {error && <p role="alert">{t('studiesSetup.publicationError')}</p>}
    {!error && !data && <p role="status">{t('lab.study.loadingStudy')}</p>}
    {data && !error && <section className={panel}>
      <div className="flex flex-wrap items-center gap-2"><span>{t('studiesSetup.publicationStatus')}</span><StudyStatusBadge status={data.status} /></div>
      {data.pausedAt && <p>{t('studiesSetup.publicationPaused')}{data.pauseReason ? `: ${data.pauseReason}` : ''}</p>}
      <p>{data.sponsorApprovedAt ? t('studiesSetup.publicationApproved') : t('studiesSetup.publicationNotApproved')}</p>
      <p>{t('studiesSetup.publicationLimited')}</p>
      {data.joinCode && <p>{t('studiesSetup.joinLink')}: <Link className="underline break-all" href={`/join/${data.joinCode}`}>/join/{data.joinCode}</Link></p>}
      {data.status === 'DRAFT' && data.role === 'OWNER' && <StudyTeamForm id={id} actionBusy={actionBusy} setActionBusy={setActionBusy} onReady={() => setTeamReady(true)} />}
      {studyName && lockAction && confirmLock === null && <button type="button" className={action} disabled={actionBusy} onClick={() => { setLockError(false); setConfirmLock(lockAction); }}>{t(lockAction === 'request' ? 'studiesSetup.reviewAndLock' : 'studiesSetup.approveLock')}</button>}
      {studyName && lockAction && confirmLock === lockAction && <div className="space-y-3"><p>{t(lockAction === 'request' ? 'studiesSetup.requestLockConfirm' : 'studiesSetup.approveLockConfirm')}</p><div className="flex flex-wrap gap-3"><button type="button" className={action} disabled={actionBusy} onClick={async () => { setActionBusy(true); setLockError(false); try { await studyFetch(`/api/studies/${id}/${lockAction === 'request' ? 'lock' : 'approve'}`, lockAction === 'approve' ? { kind: 'lock' } : {}); setConfirmLock(null); await mutate(); } catch { setLockError(true); } finally { setActionBusy(false); } }}>{t(lockAction === 'request' ? 'studiesSetup.reviewAndLock' : 'studiesSetup.approveLock')}</button><button type="button" className={action} disabled={actionBusy} onClick={() => setConfirmLock(null)}>{t('studiesSetup.cancelCloseEnrolment')}</button></div>{lockError && <p role="alert">{t('studiesSetup.lockActionError')}</p>}</div>}
      {studyName && ((data.status === 'RECRUITING' && canCloseEnrolment) || (data.status === 'COLLECTING' && canCloseCollection) || (data.status === 'LOCKED' && canOpenEnrolment && !data.pausedAt && data.sponsorApprovedAt)) && confirmClose !== data.status && <button type="button" className={action} disabled={actionBusy} onClick={() => { setCloseError(false); setConfirmClose(data.status as 'LOCKED' | 'RECRUITING' | 'COLLECTING'); }}>{t(openingEnrolment ? 'studiesSetup.openEnrolment' : closingCollection ? 'studiesSetup.closeCollection' : 'studiesSetup.closeEnrolment')}</button>}
      {studyName && confirmClose === data.status && (!openingEnrolment || (!data.pausedAt && data.sponsorApprovedAt)) && <div className="space-y-3">
        <p>{t(openingEnrolment ? 'studiesSetup.openEnrolmentConfirm' : closingCollection ? 'studiesSetup.closeCollectionConfirm' : 'studiesSetup.closeEnrolmentConfirm')}</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={action} disabled={actionBusy} onClick={async () => {
            if (actionBusy) return;
            setActionBusy(true); setClosing(true); setCloseError(false);
            try {
              await studyFetch(`/api/studies/${id}/${openingEnrolment ? 'enrolment-open' : closingCollection ? 'collection-close' : 'enrolment-close'}`, {});
              await mutate({ ...data, status: openingEnrolment ? 'RECRUITING' : closingCollection ? 'ANALYSIS' : 'COLLECTING' }, { revalidate: false });
              setConfirmClose(null);
              void mutate();
            } catch { setCloseError(true); } finally { setClosing(false); setActionBusy(false); }
          }}>{t(openingEnrolment ? 'studiesSetup.confirmOpenEnrolment' : closingCollection ? 'studiesSetup.confirmCloseCollection' : 'studiesSetup.confirmCloseEnrolment')}</button>
          <button type="button" className={action} disabled={closing} onClick={() => setConfirmClose(null)}>{t('studiesSetup.cancelCloseEnrolment')}</button>
        </div>
        {closeError && <p role="alert">{t(openingEnrolment ? 'studiesSetup.openEnrolmentError' : closingCollection ? 'studiesSetup.closeCollectionError' : 'studiesSetup.closeEnrolmentError')}</p>}
      </div>}
      {studyName && data.status === 'ANALYSIS' && (data.role === 'OWNER' || data.role === 'SPONSOR') && <StudyReportForm id={id} role={data.role} actionBusy={actionBusy} setActionBusy={setActionBusy} onDone={() => { void mutate(); }} />}
    </section>}
    {studyName && data && !error && canRecordDeviation && ['RECRUITING', 'COLLECTING', 'ANALYSIS'].includes(data.status) && <StudyDeviationForm key={`${id}:${data.status}`} id={id} actionBusy={actionBusy} setActionBusy={setActionBusy} />}
    {studyName && data && !error && canStop && ['DRAFT', 'AWAITING_APPROVAL', 'PUBLISHING', 'LOCKED', 'RECRUITING', 'COLLECTING', 'ANALYSIS'].includes(data.status) && <StudyStopForm key={`${id}:${studyName}:${condition}`} id={id} name={studyName} actionBusy={actionBusy} setActionBusy={setActionBusy} onStopped={() => { void mutate({ ...data, status: 'STOPPED' }, { revalidate: true }); }} />}
    {data && <ResearchReceipts key={id} id={id} />}
  </main>;
}

function StudyReportForm({ id, role, actionBusy, setActionBusy, onDone }: { id: string; role: string; actionBusy: boolean; setActionBusy: (busy: boolean) => void; onDone: () => void }) {
  const t = useT();
  const [error, setError] = useState(false);
  return <section className="border-t border-[var(--color-border)] pt-4 mt-4 space-y-3">
    <h2 className="text-lg font-medium">{t('studiesSetup.report')}</h2>
    <button type="button" className={action} disabled={actionBusy} onClick={async () => { setActionBusy(true); setError(false); try { await studyFetch(`/api/studies/${id}/report-publish`, {}); onDone(); } catch { setError(true); } finally { setActionBusy(false); } }}>{t(role === 'SPONSOR' ? 'studiesSetup.approveReport' : 'studiesSetup.draftReport')}</button>
    <a className={action} href={`/api/studies/${id}/reviewer-export`} target="_blank" rel="noreferrer">{t('studiesParticipant.reviewerExport')}</a>
    <p className="text-sm text-[var(--text-secondary)]">{t('studiesParticipant.verifierExportHelp')}</p>
    {error && <p role="alert">{t('studiesSetup.reportActionError')}</p>}
  </section>;
}

function StudyTeamForm({ id, actionBusy, setActionBusy, onReady }: { id: string; actionBusy: boolean; setActionBusy: (busy: boolean) => void; onReady: () => void }) {
  const t = useT();
  const [sponsorId, setSponsorId] = useState('');
  const [coordinatorId, setCoordinatorId] = useState('');
  const [error, setError] = useState(false);
  return <form className="space-y-3 border-t border-[var(--color-border)] pt-4" onSubmit={async event => {
    event.preventDefault();
    if (actionBusy || !sponsorId.trim() || !coordinatorId.trim() || sponsorId.trim() === coordinatorId.trim()) return;
    setActionBusy(true); setError(false);
    try {
      await studyFetch(`/api/studies/${id}/team`, { sponsorId: sponsorId.trim(), coordinatorId: coordinatorId.trim() });
      onReady();
    } catch { setError(true); } finally { setActionBusy(false); }
  }}>
    <h2 className="text-lg font-medium">{t('studiesSetup.teamAssignmentTitle')}</h2>
    <p className="text-sm text-[var(--text-secondary)]">{t('studiesSetup.teamAssignmentBody')}</p>
    <label className="block text-sm">{t('studiesSetup.sponsorUserId')}<input required className={`${control} mt-2`} value={sponsorId} onChange={event => setSponsorId(event.target.value)} /></label>
    <label className="block text-sm">{t('studiesSetup.coordinatorUserId')}<input required className={`${control} mt-2`} value={coordinatorId} onChange={event => setCoordinatorId(event.target.value)} /></label>
    <button type="submit" className={action} disabled={actionBusy || !sponsorId.trim() || !coordinatorId.trim() || sponsorId.trim() === coordinatorId.trim()}>{t('studiesSetup.assignTeam')}</button>
    {error && <p role="alert">{t('studiesSetup.teamAssignmentError')}</p>}
  </form>;
}

function StudyStopForm({ id, name, actionBusy, setActionBusy, onStopped }: { id: string; name: string; actionBusy: boolean; setActionBusy: (busy: boolean) => void; onStopped: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return <section className={panel}>
    <h2 className="text-xl font-medium">{t('studiesSetup.stopStudy')}</h2>
    {!open ? <button type="button" className={action} disabled={actionBusy} onClick={() => setOpen(true)}>{t('studiesSetup.stopStudy')}</button> :
      <form className="space-y-4" onSubmit={async event => {
        event.preventDefault();
        if (!reason || !confirmed || actionBusy) return;
        setActionBusy(true); setBusy(true); setError(false);
        try { await studyFetch(`/api/studies/${id}/stop`, { reason }); onStopped(); }
        catch { setError(true); } finally { setBusy(false); setActionBusy(false); }
      }}>
        <p>{t('studiesSetup.stopConsequence')}</p>
        <p className="break-words">{t('studiesSetup.stopForStudy', { name })}</p>
        <label className="block text-sm">{t('studiesSetup.stopReason')}
          <select required disabled={busy} className={`${control} mt-2`} value={reason} onChange={event => { setReason(event.target.value); setConfirmed(false); }}>
            <option value="">{t('studiesSetup.stopChoose')}</option>
            <option value="safety">{t('studiesSetup.stopSafety')}</option>
            <option value="recruitment">{t('studiesSetup.stopRecruitment')}</option>
            <option value="technical">{t('studiesSetup.stopTechnical')}</option>
            <option value="sponsor-decision">{t('studiesSetup.stopSponsor')}</option>
            <option value="other">{t('studiesSetup.stopOther')}</option>
          </select>
        </label>
        <label className="flex items-start gap-3"><input type="checkbox" disabled={busy} checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />{t('studiesSetup.confirmStop')}</label>
        <div className="flex flex-wrap gap-3"><button className={action} disabled={actionBusy || !reason || !confirmed}>{t('studiesSetup.stop')}</button><button type="button" className={action} disabled={busy} onClick={() => { setOpen(false); setReason(''); setConfirmed(false); setError(false); }}>{t('studiesSetup.cancelCloseEnrolment')}</button></div>
        {error && <p role="alert">{t('studiesSetup.stopError')}</p>}
      </form>}
  </section>;
}

function StudyDeviationForm({ id, actionBusy, setActionBusy }: { id: string; actionBusy: boolean; setActionBusy: (busy: boolean) => void }) {
  const t = useT();
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<'success' | 'error' | null>(null);
  return <form className={panel} onSubmit={async event => {
    event.preventDefault();
    if (!code || actionBusy) return;
    setActionBusy(true); setBusy(true); setResult(null);
    try {
      await studyFetch(`/api/studies/${id}/deviations`, { code, ...(note.trim() ? { note: note.trim() } : {}) });
      setCode(''); setNote(''); setResult('success');
    } catch { setResult('error'); } finally { setBusy(false); setActionBusy(false); }
  }}>
    <h2 className="text-xl font-medium">{t('studiesSetup.deviationTitle')}</h2>
    <label className="block text-sm">{t('studiesSetup.deviationType')}
      <select required className={`${control} mt-2`} value={code} onChange={event => setCode(event.target.value)}>
        <option value="">{t('studiesSetup.deviationChoose')}</option>
        <option value="missed-window">{t('studiesSetup.deviationMissed')}</option>
        <option value="wrong-condition">{t('studiesSetup.deviationWrong')}</option>
        <option value="protocol-violation">{t('studiesSetup.deviationProtocol')}</option>
        <option value="other">{t('studiesSetup.deviationOther')}</option>
      </select>
    </label>
    <label className="block text-sm">{t('studiesSetup.deviationOptionalNote')}
      <textarea maxLength={2000} className={`${control} mt-2`} value={note} onChange={event => setNote(event.target.value)} />
    </label>
    <p className="text-sm text-[var(--text-secondary)]">{t('studiesSetup.deviationPrivacy')}</p>
    <button className={action} disabled={actionBusy || !code}>{busy ? t('studiesSetup.deviationSaving') : t('studiesSetup.deviationSave')}</button>
    {result && <p role={result === 'error' ? 'alert' : 'status'}>{t(result === 'error' ? 'studiesSetup.deviationError' : 'studiesSetup.deviationSaved')}</p>}
  </form>;
}

function ResearchReceipts({ id }: { id: string }) {
  const t = useT();
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const cursor = cursors[cursors.length - 1];
  const url = `/api/studies/${id}/receipts${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`;
  const { data, error, mutate, isValidating } = useSWR<{ items: { id: string; kind: string; sequence: number; generation: number; state: string }[]; nextCursor: string | null }>(url, studyFetch, { keepPreviousData: false });
  const states: Record<string, string> = { INTENT: 'receiptIntent', SIGNED: 'receiptSigned', BROADCAST: 'receiptBroadcast', INCLUDED: 'receiptIncluded', FINAL: 'receiptFinal', NEEDS_ATTENTION: 'receiptAttention', INVALIDATED_BY_REORG: 'receiptInvalidated' };
  const kinds: Record<string, string> = { lock: 'receiptLock', amendment: 'receiptAmendment', report: 'receiptReport', stop: 'receiptStop' };
  return <section className={panel}>
    <h2 className="text-xl font-medium">{t('studiesSetup.receiptsTitle')}</h2>
    {error && <p role="alert">{t('studiesSetup.receiptsError')}</p>}
    {!data && !error && <p role="status">{t('studiesSetup.loading')}</p>}
    {!error && data?.items.length === 0 && <p>{t('studiesSetup.receiptsEmpty')}</p>}
    {!error && data?.items.map(item => <div key={item.id} className="border-t border-[var(--color-border)] py-3">
      <p>{kinds[item.kind] ? t(`studiesSetup.${kinds[item.kind]}`) : item.kind} · {t('studiesSetup.receiptVersion', { sequence: item.sequence, generation: item.generation })}</p>
      <p className="text-sm text-[var(--text-secondary)]">{states[item.state] ? t(`studiesSetup.${states[item.state]}`) : item.state}</p>
    </div>)}
    <div className="flex flex-wrap gap-3">
      {cursors.length > 1 && <button type="button" className={action} onClick={() => setCursors(current => current.slice(0, -1))}>{t('studiesSetup.receiptsPrevious')}</button>}
      {!error && data?.nextCursor && <button type="button" className={action} onClick={() => setCursors(current => [...current, data.nextCursor])}>{t('studiesSetup.receiptsNext')}</button>}
      <button type="button" className={action} disabled={isValidating} onClick={() => { void mutate(); }}>{t('studiesSetup.receiptsRefresh')}</button>
    </div>
  </section>;
}

export function ProtocolSummary({ protocol }: { protocol: StudyProtocol }) {
  const t = useT();
  return <div className="space-y-3 text-sm"><p>{protocol.hypothesis}</p><p>{protocol.startDate} · {t('lab.study.dailyCheckIns', { count: protocol.durationDays })}</p><p>A: {protocol.intervention.a}<br />B: {protocol.intervention.b}</p><p>{t('lab.study.outcomeSummary', { name: protocol.outcome.name, min: protocol.outcome.min, max: protocol.outcome.max, unit: protocol.outcome.unit })}</p><p className="whitespace-pre-wrap">{protocol.consentText}</p><p>{t('lab.study.studyContact', { contact: protocol.researcherContact })}</p></div>;
}
