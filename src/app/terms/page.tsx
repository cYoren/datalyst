import type { Metadata } from 'next';
import { withCanonical } from '@/lib/brand';
import { getI18n } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    return withCanonical('/terms', {
        title: t('legal.terms.meta.title'),
        description: t('legal.terms.meta.description'),
    });
}

export default async function TermsPage() {
    const { t } = await getI18n();

    return (
        <div className="min-h-dvh safe-area-page bg-[var(--color-bg-page)]">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
                <header className="space-y-2">
                    <h1 className="text-3xl font-bold text-[var(--text-primary)]">{t('legal.terms.title')}</h1>
                    <p className="text-sm text-[var(--text-tertiary)]">{t('legal.terms.effective')}</p>
                </header>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.terms.provider.title')}</h2>
                    <p>
                        {t('legal.terms.provider.body')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.terms.use.title')}</h2>
                    <p>
                        {t('legal.terms.use.body')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.terms.disclaimer.title')}</h2>
                    <p>
                        {t('legal.terms.disclaimer.body')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.terms.availability.title')}</h2>
                    <p>
                        {t('legal.terms.availability.body')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.terms.termination.title')}</h2>
                    <p>
                        {t('legal.terms.termination.body')}
                    </p>
                </section>
            </div>
        </div>
    );
}
