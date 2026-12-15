'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { useI18n } from '@/i18n/client';
import { participationDisclosure, studyProtocolV2RecordSchema, type StudyProtocol, type StudyProtocolV2 } from '@/studies/protocol';
import { action, panel, ProtocolSummary, studyFetch } from '../StudyWorkspace';

type Invitation = { name: string; protocol: StudyProtocol | StudyProtocolV2; protocolHash: string; lockCommitment?: string | null; consentVersion?: string | null; participationDisclosure?: string };
type Participation = { name: string; protocol: StudyProtocol | StudyProtocolV2; withdrawnAt: string | null; experimentId: string; today: string; scheduledDays: number; schedule: { date: string; condition: string }[]; consent: { acceptedAt: string; protocolHash: string; text: string } | null };

const digestHex = async (text: string) => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text.normalize('NFC')));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
};

export function StudyJoin({ code }: { code: string }) {
  const { locale, t } = useI18n();
  const { data, error } = useSWR<Invitation>(`/api/studies/join/${encodeURIComponent(code)}`, studyFetch);
  const [accepted, setAccepted] = useState(false);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState<{ id: string } | null>(null);
  const [message, setMessage] = useState('');
  const v2Result = data?.protocol && 'schemaVersion' in data.protocol && data.protocol.schemaVersion === 'datalyst.study.v2' ? studyProtocolV2RecordSchema.safeParse(data.protocol) : null;
  if (v2Result && !v2Result.success) return <p role="alert">{t('studiesParticipant.invalidInvitation')}</p>;
  const v2 = v2Result?.success ? v2Result.data : null;
  const eligible = v2 ? v2.eligibility.questions.every((question, index) => answers[index] === question.qualifyingAnswer) : true;
  const consentText = v2 ? v2.consent.texts[locale] ?? v2.consent.texts.en : null;
  const v1ConsentText = !v2 && data?.protocol && 'consentText' in data.protocol ? data.protocol.consentText : null;
  const disclosure = data?.participationDisclosure ?? participationDisclosure;
  if (error) return <p role="alert">{t('studiesParticipant.requestError')}</p>;
  if (!data) return <p role="status">{t('studiesParticipant.loading')}</p>;
  if (joined) return <main className={`${panel} mx-auto max-w-2xl space-y-4`}><h1 className="text-2xl">{t('studiesParticipant.joined', { name: data.name })}</h1><p>{t('studiesParticipant.joinedBody')}</p><Link className={action} href={`/lab/studies/${joined.id}/participation`}>{t('studiesParticipant.openSchedule')}</Link><Link className="underline" href="/dashboard">{t('studiesParticipant.openCheckin')}</Link></main>;
  const protocolSummary = v2 ? <div className="space-y-3 text-sm"><p>{v2.hypothesis}</p><p>{v2.startDate} · {t('common.units.days', { count: v2.durationDays })} · {v2.outcome.name} ({v2.outcome.unit})</p><p>A: {v2.intervention.a}<br />B: {v2.intervention.b}</p><p>{t('studiesParticipant.team')}: {v2.team.sponsor}; {v2.team.investigator}; {v2.team.coordinator}</p></div> : <ProtocolSummary protocol={data.protocol as StudyProtocol} />;
  return <main className="mx-auto max-w-2xl space-y-6 text-[var(--text-primary)]"><Link href="/lab/studies" className="text-sm underline">{t('lab.study.backToStudies')}</Link><header><h1 className="text-3xl font-semibold">{t('studiesParticipant.invitationTitle', { name: data.name })}</h1><p className="mt-3 text-[var(--text-secondary)]">{t('studiesParticipant.invitationIntro')}</p></header><section className={panel}><h2 className="text-xl">{t('studiesParticipant.whatToExpect')}</h2><p>{t('studiesParticipant.duration', { days: v2?.durationDays ?? data.protocol.durationDays })}</p><p className="text-sm text-[var(--text-secondary)]">{t('studiesParticipant.dataDisclosure')}</p>{protocolSummary}</section><form className={panel} onSubmit={async event => { event.preventDefault(); setBusy(true); setMessage(''); try { const body = v2 ? { protocolHash: data.protocolHash, accepted: true as const, lockCommitment: data.lockCommitment ?? '', consentVersion: data.consentVersion ?? v2.consent.version, locale, consentHash: await digestHex(consentText ?? ''), eligibilityAnswers: answers } : { protocolHash: data.protocolHash, accepted: true as const }; setJoined(await studyFetch(`/api/studies/join/${encodeURIComponent(code)}`, body)); } catch { setMessage(t('studiesParticipant.requestError')); } finally { setBusy(false); } }}><h2 className="text-xl">{v2 ? t('studiesParticipant.eligibility') : t('studiesParticipant.consent')}</h2>{v2 && v2.eligibility.questions.map((question, index) => <fieldset key={question.question} className="space-y-2"><legend className="text-sm">{question.question}</legend><div className="flex gap-4"><label><input required type="radio" name={`eligibility-${index}`} checked={answers[index] === true} onChange={() => setAnswers(current => { const next = [...current]; next[index] = true; return next; })} /> {t('studiesParticipant.answerYes')}</label><label><input required type="radio" name={`eligibility-${index}`} checked={answers[index] === false} onChange={() => setAnswers(current => { const next = [...current]; next[index] = false; return next; })} /> {t('studiesParticipant.answerNo')}</label></div></fieldset>)}<p className="whitespace-pre-wrap text-sm text-[var(--text-secondary)]">{`${v2 ? consentText ?? '' : v1ConsentText ?? ''}\n\n${disclosure}`}</p><label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm"><input className="mt-1 size-5 min-h-0 shrink-0" type="checkbox" required checked={accepted} onChange={event => setAccepted(event.target.checked)} /><span>{t('studiesParticipant.acceptConsent')}</span></label>{v2 && !eligible && answers.length === v2.eligibility.questions.length && <p role="alert">{t('studiesParticipant.refuse')}</p>}<button className={action} disabled={!accepted || !eligible || busy}>{busy ? t('studiesParticipant.joining') : t('studiesParticipant.join')}</button>{message && <p role="alert">{message}</p>}</form></main>;
}

export function StudyParticipation({ id }: { id: string }) {
  const { formatDate, t } = useI18n();
  const { data, error, mutate } = useSWR<Participation>(`/api/studies/${id}/participation`, studyFetch);
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const reasons = useMemo(() => [['burden', 'studiesParticipant.reasonBurden'], ['side-effect', 'studiesParticipant.reasonSideEffect'], ['no-longer-interested', 'studiesParticipant.reasonInterest'], ['technical', 'studiesParticipant.reasonTechnical'], ['other', 'studiesParticipant.reasonOther']] as const, []);
  if (error) return <p role="alert">{t('studiesParticipant.requestError')}</p>;
  if (!data) return <p role="status">{t('studiesParticipant.loading')}</p>;
  const today = data.schedule.find(item => item.date === data.today);
  const passed = data.schedule.filter(item => item.date < data.today).length;
  return <main className="mx-auto max-w-3xl space-y-6 text-[var(--text-primary)]"><Link href="/lab/studies" className="text-sm underline">{t('lab.study.backToStudies')}</Link><h1 className="text-3xl font-semibold">{data.name}</h1><section className={panel}><h2 className="text-xl">{t('studiesParticipant.today')}</h2>{data.withdrawnAt ? <p>{t('lab.join.withdrew', { date: formatDate(new Date(data.withdrawnAt)) })}</p> : today ? <><p>{today.date} · {today.condition}</p><p className="text-sm text-[var(--text-secondary)]">{today.condition === 'A' ? data.protocol.intervention.a : data.protocol.intervention.b}</p><Link className={action} href="/dashboard">{t('studiesParticipant.openCheckin')}</Link></> : <p>{t('studiesParticipant.noCheckinToday')}</p>}</section><section className={panel}><h2 className="text-xl">{t('studiesParticipant.progress')}</h2><p>{t('studiesParticipant.completedDays', { count: data.withdrawnAt ? data.scheduledDays : passed })}</p><div className="grid gap-2 sm:grid-cols-2">{data.schedule.map(item => <p key={item.date} className="border border-[var(--color-border)] p-3 text-sm"><span className="font-mono">{item.date} · {item.condition}</span><br />{item.condition === 'A' ? data.protocol.intervention.a : data.protocol.intervention.b}</p>)}</div>{!data.schedule.length && <p>{t('studiesParticipant.noSchedule')}</p>}</section>{!data.withdrawnAt && <form className={panel} onSubmit={async event => { event.preventDefault(); setBusy(true); setMessage(''); try { await studyFetch(`/api/studies/${id}/withdraw`, { ...(reason ? { reason } : {}) }); setConfirm(false); setReason(''); await mutate(); } catch { setMessage(t('studiesParticipant.requestError')); } finally { setBusy(false); } }}><h2 className="text-xl">{t('studiesParticipant.withdraw')}</h2><p className="text-sm text-[var(--text-secondary)]">{t('studiesParticipant.withdrawBody')}</p><label className="block text-sm">{t('studiesParticipant.withdrawReason')}<select className={`${action} mt-2 w-full`} value={reason} onChange={event => setReason(event.target.value)}><option value="">{t('studiesParticipant.reasonChoose')}</option>{reasons.map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}</select></label><label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm"><input className="mt-1 size-5 min-h-0 shrink-0" type="checkbox" required checked={confirm} onChange={event => setConfirm(event.target.checked)} />{t('studiesParticipant.withdrawConfirm')}</label><button className={action} disabled={!confirm || busy}>{busy ? t('studiesParticipant.withdrawing') : t('studiesParticipant.withdrawAction')}</button>{message && <p role="alert">{message}</p>}</form>}</main>;
}
