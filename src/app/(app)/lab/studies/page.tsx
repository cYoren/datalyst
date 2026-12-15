'use client';

import Link from 'next/link';
import useSWR from 'swr';
import { useT } from '@/i18n/client';
import { action, panel, studyFetch, StudyCreationForm } from '@/components/studies/StudyWorkspace';
import { StudyStatusBadge } from '@/components/studies/StudyStatusBadge';

type Study = { id: string; name: string; status: string };
type StudyList = {
  researcher: Study[];
  participant: { study: Study; withdrawnAt: string | null }[];
};

export default function StudiesPage() {
  const t = useT();
  const { data, error } = useSWR<StudyList>('/api/studies', studyFetch);
  return <div className="mx-auto max-w-4xl space-y-6 text-[var(--color-text-primary)]">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-semibold">{t('studiesSetup.studyListTitle')}</h1><p className="mt-3 text-[var(--text-secondary)]">{t('studiesSetup.studyListIntro')}</p></div><Link className={action} href="/lab/studies/new">{t('studiesSetup.newStudy')}</Link>
    </header>
    <section className={panel} aria-labelledby="study-list-heading">
      <h2 id="study-list-heading" className="text-xl font-medium">{t('studiesSetup.workspaceTitle')}</h2>
      {!data && !error && <p role="status">{t('studiesSetup.loading')}</p>}
      {error && <p role="alert">{t('studiesSetup.error')}</p>}
      {data?.researcher.length === 0 && <p>{t('studiesSetup.empty')}</p>}
      {data?.researcher.map(study => <Link key={study.id} href={`/lab/studies/${study.id}`} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] py-3"><span>{study.name}</span><StudyStatusBadge status={study.status} /></Link>)}
    </section>
    {data && data.participant.length > 0 && <section className={panel} aria-labelledby="participation-heading">
      <h2 id="participation-heading" className="text-xl font-medium">{t('studiesSetup.participationTitle')}</h2>
      {data.participant.map(({ study, withdrawnAt }) => <Link key={study.id} className="block py-2 underline" href={`/lab/studies/${study.id}/participation`}>{study.name}{withdrawnAt ? t('studiesSetup.withdrawn') : ''}</Link>)}
    </section>}
    <details className="rounded-[var(--radius-card)] border border-dashed border-[var(--color-border)] p-5">
      <summary className="cursor-pointer font-semibold text-[var(--text-primary)]">{t('studiesSetup.pilotJsonTitle')}</summary>
      <div className="space-y-3 pt-4">
        <p className="text-sm text-[var(--text-secondary)]">{t('studiesSetup.pilotJsonBody')}</p>
        <StudyCreationForm />
      </div>
    </details>
  </div>;
}
