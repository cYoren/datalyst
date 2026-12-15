import Link from 'next/link';
import { getI18n } from '@/i18n/server';
import { canHostStudy } from '@cloud/research';
import { StudySetupForm } from '@/components/studies/StudySetupForm';

export default async function NewStudyPage() {
  const { t } = await getI18n();
  const available = canHostStudy();
  return <div className="mx-auto max-w-4xl space-y-6 text-[var(--color-text-primary)]"><Link className="text-sm underline" href="/lab/studies">{t('studiesSetup.back')}</Link><header><h1 className="text-3xl font-semibold">{t('studiesSetup.title')}</h1><p className="mt-3 max-w-2xl text-[var(--text-secondary)]">{t('studiesSetup.intro')}</p></header><StudySetupForm available={available} /></div>;
}
