import Link from 'next/link';
import type { Metadata } from 'next';
import { withCanonical } from '@/lib/brand';
import { getI18n } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    return withCanonical('/contact', {
        title: t('legal.contact.meta.title'),
        description: t('legal.contact.meta.description'),
    });
}

export default async function ContactPage() {
    const { t } = await getI18n();

    return (
        <div className="min-h-dvh safe-area-page bg-[var(--color-bg-page)]">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
                <header className="space-y-2">
                    <h1 className="text-3xl font-bold text-[var(--text-primary)]">{t('legal.contact.title')}</h1>
                    <p className="text-sm text-[var(--text-tertiary)]">
                        {t('legal.contact.subtitle')}
                    </p>
                </header>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.contact.company.title')}</h2>
                    <p>
                        {t('legal.contact.company.body')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.contact.privacy.title')}</h2>
                    <p>
                        {t('legal.contact.privacy.bodyBefore')}<Link className="text-[var(--color-accent)] hover:underline" href="mailto:support@datalyst.one">support@datalyst.one</Link>
                        {t('legal.contact.privacy.bodyAfter')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.contact.support.title')}</h2>
                    <p>
                        {t('legal.contact.support.bodyBefore')}<Link className="text-[var(--color-accent)] hover:underline" href="mailto:support@datalyst.one">support@datalyst.one</Link>
                        {t('legal.contact.support.bodyAfter')}
                    </p>
                </section>
            </div>
        </div>
    );
}
