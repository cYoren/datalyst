import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getI18n } from '@/i18n/server';
import { publicStudyReport } from '@/studies/public-report';
import { HashValue } from '@/components/studies/HashValue';

type Props = { params: Promise<{ uid: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const report = await publicStudyReport((await params).uid);
  const { t } = await getI18n();
  const candidateName = report && 'name' in report ? report.name : report && 'study' in report ? report.study.name : undefined;
  const name = typeof candidateName === 'string' ? candidateName : t('studiesParticipant.reportTitle');
  const title = report ? t('studiesParticipant.reportTitleNamed', { name }) : t('studiesParticipant.reportTitle');
  const description = report ? t('studiesParticipant.reportDescription', { name }) : t('studiesParticipant.reportNotFoundBody');
  return { title, description, openGraph: { title, description, type: 'article' }, twitter: { card: 'summary', title, description } };
}

export default async function PublicReportPage({ params }: Props) {
  const { t } = await getI18n();
  const report = await publicStudyReport((await params).uid);
  if (!report) notFound();
  if (report.purged) return <main className="mx-auto min-h-dvh max-w-3xl pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))]"><h1 className="text-3xl font-semibold">{t('studiesParticipant.reportUnavailable')}</h1><p className="mt-3">{t('studiesParticipant.reportUnavailableBody')}</p></main>;
  const record = report.record as { primary?: unknown; analysisVersion?: unknown; flowCounts?: Record<string, unknown>; suppressedCells?: unknown[]; suppressionReason?: unknown; missingness?: Record<string, unknown>; deviations?: Record<string, unknown>; limitations?: unknown; lockUid?: unknown; supersedes?: unknown; reason?: unknown };
  const primary = record.primary && typeof record.primary === 'object' ? record.primary as { estimate?: unknown; lower95?: unknown; upper95?: unknown } : null;
  const primaryValue = typeof primary?.estimate === 'number' ? primary.estimate.toFixed(3) : t('studiesParticipant.suppressedEstimate');
  const interval = typeof primary?.lower95 === 'number' && typeof primary.upper95 === 'number' ? `[${primary.lower95.toFixed(3)}, ${primary.upper95.toFixed(3)}]` : t('studiesParticipant.suppressedEstimate');
  const stopped = report.kind === 'stop';
  return <main className="mx-auto min-h-dvh max-w-3xl space-y-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))] text-[var(--text-primary)]">
    <header><p className="text-sm text-[var(--text-secondary)]">{t('studiesParticipant.publicReport')}</p><h1 className="mt-2 text-3xl font-semibold">{report.study.name}</h1><p className="mt-3 text-[var(--text-secondary)]">{stopped ? t('studiesParticipant.stopIntro') : t('studiesParticipant.reportIntro')}</p></header>
    {stopped ? <section className="space-y-3 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5"><h2 className="text-xl font-medium">{t('studiesParticipant.stopRecord')}</h2><p>{t('studiesParticipant.stopReason')}: {String(record.reason ?? t('studiesParticipant.noStopReason'))}</p></section> : <section className="space-y-3 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5"><h2 className="text-xl font-medium">{t('studiesParticipant.estimate')}</h2><p className="text-2xl">{primaryValue}</p><p>{t('studiesParticipant.interval')}: {interval}</p><p className="text-sm text-[var(--text-secondary)]">{t('studiesParticipant.method')}: {String(record.analysisVersion ?? t('studiesParticipant.defaultMethod'))}</p>{record.suppressionReason != null && <p className="text-sm text-[var(--text-secondary)]">{String(record.suppressionReason)}</p>}</section>}
    <section className="space-y-3 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5"><h2 className="text-xl font-medium">{t('studiesParticipant.flow')}</h2>{Object.entries(record.flowCounts ?? {}).map(([key, value]) => <p className="flex justify-between border-b border-[var(--color-border)] py-2 text-sm" key={key}><span>{t(`studiesParticipant.flow.${key}`)}</span><span>{typeof value === 'number' ? value : t('studiesParticipant.suppressed')}</span></p>)}<p className="text-sm text-[var(--text-secondary)]">{t('studiesParticipant.suppressionHelp')}</p></section>
    <section className="space-y-3 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5"><h2 className="text-xl font-medium">{t('studiesParticipant.limitations')}</h2><p>{String(record.limitations ?? t('studiesParticipant.noLimitations'))}</p>{Object.entries(record.missingness ?? {}).map(([key, value]) => <p className="text-sm" key={`missingness-${key}`}>{t('studiesParticipant.missingness', { key, value: String(value) })}</p>)}{Object.entries(record.deviations ?? {}).map(([key, value]) => <p className="text-sm" key={`deviation-${key}`}>{t('studiesParticipant.deviation', { key, value: String(value) })}</p>)}{Array.isArray(record.suppressedCells) && record.suppressedCells.length > 0 && <p className="text-sm text-[var(--text-secondary)]">{t('studiesParticipant.suppressedCells', { count: record.suppressedCells.length })}</p>}</section>
    <section className="space-y-3 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-5"><h2 className="text-xl font-medium">{t('studiesParticipant.verification')}</h2><HashValue full label={t('studiesParticipant.receipt')} value={String(report.uid)} /><HashValue full label={t('studiesParticipant.commitment')} value={String(report.commitment)} />{record.lockUid != null && <HashValue full label={t('studiesParticipant.lock')} value={String(record.lockUid)} />}{record.supersedes != null && <HashValue full label={t('studiesParticipant.supersedes')} value={String(record.supersedes)} />}<p className="text-sm text-[var(--text-secondary)]">{t('studiesParticipant.verifierHelp')}</p></section>
  </main>;
}
