import { getI18n } from '@/i18n/server';

export default async function ReportNotFound() {
  const { t } = await getI18n();
  return <main className="mx-auto max-w-3xl p-6"><h1 className="text-3xl font-semibold">{t('studiesParticipant.reportNotFound')}</h1><p className="mt-3">{t('studiesParticipant.reportNotFoundBody')}</p></main>;
}
