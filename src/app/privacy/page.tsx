import Link from 'next/link';
import type { Metadata } from 'next';
import { withCanonical } from '@/lib/brand';
import { getI18n } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    return withCanonical('/privacy', {
        title: t('legal.privacy.meta.title'),
        description: t('legal.privacy.meta.description'),
    });
}

export default async function PrivacyPage() {
    const { t } = await getI18n();

    return (
        <div className="min-h-dvh safe-area-page bg-[var(--color-bg-page)]">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
                <header className="space-y-2">
                    <h1 className="text-3xl font-bold text-[var(--text-primary)]">{t('legal.privacy.title')}</h1>
                    <p className="text-sm text-[var(--text-tertiary)]">{t('legal.privacy.lastUpdated')}</p>
                </header>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.who.title')}</h2>
                    <p>
                        {t('legal.privacy.who.body')}
                    </p>
                    <p>
                        {t('legal.privacy.who.contactLabel')} <Link className="text-[var(--color-accent)] hover:underline" href="mailto:contato@medicinahub.com.br">contato@medicinahub.com.br</Link>
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.collect.title')}</h2>
                    <ul className="list-disc pl-5 space-y-2">
                        <li>{t('legal.privacy.collect.account')}</li>
                        <li>{t('legal.privacy.collect.health')}</li>
                        <li>{t('legal.privacy.collect.usage')}</li>
                        <li>{t('legal.privacy.collect.consent')}</li>
                    </ul>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.health.title')}</h2>
                    <p>
                        {t('legal.privacy.health.body')}
                    </p>
                    <ul className="list-disc pl-5 space-y-2">
                        <li>
                            <strong>{t('legal.privacy.health.accessLabel')}</strong> {t('legal.privacy.health.accessBody')}
                        </li>
                        <li>
                            <strong>{t('legal.privacy.health.useLabel')}</strong> {t('legal.privacy.health.useBody')}
                        </li>
                        <li>
                            <strong>{t('legal.privacy.health.processLabel')}</strong> {t('legal.privacy.health.processBody')}
                        </li>
                        <li>
                            <strong>{t('legal.privacy.health.controlLabel')}</strong> {t('legal.privacy.health.controlBody')}
                        </li>
                    </ul>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.device.title')}</h2>
                    <p>
                        {t('legal.privacy.device.bodyBefore')}
                        <Link className="text-[var(--color-accent)] hover:underline" href="/cookies">{t('legal.common.cookieNotice')}</Link>
                        {t('legal.privacy.device.bodyAfter')}
                    </p>
                    <p>
                        {t('legal.privacy.device.legacy')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.use.title')}</h2>
                    <ul className="list-disc pl-5 space-y-2">
                        <li>{t('legal.privacy.use.item1')}</li>
                        <li>{t('legal.privacy.use.item2')}</li>
                        <li>{t('legal.privacy.use.item3')}</li>
                    </ul>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.bases.title')}</h2>
                    <p>
                        {t('legal.privacy.bases.body')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.sharing.title')}</h2>
                    <p>
                        {t('legal.privacy.sharing.body')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.analytics.title')}</h2>
                    <p>
                        <strong>{t('legal.privacy.analytics.lead')}</strong> {t('legal.privacy.analytics.body')}
                    </p>
                    <p>
                        {t('legal.privacy.analytics.selfHosted')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.extension.title')}</h2>
                    <p>
                        {t('legal.privacy.extension.body')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.retention.title')}</h2>
                    <p>
                        {t('legal.privacy.retention.body')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.privacy.rights.title')}</h2>
                    <p>
                        {t('legal.privacy.rights.body')}
                    </p>
                </section>
            </div>
        </div>
    );
}
