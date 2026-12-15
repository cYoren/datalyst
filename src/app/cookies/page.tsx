import Link from 'next/link';
import type { Metadata } from 'next';
import { withCanonical } from '@/lib/brand';
import { getI18n } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    return withCanonical('/cookies', {
        title: t('legal.cookies.meta.title'),
        description: t('legal.cookies.meta.description'),
    });
}

export default async function CookiesPage() {
    const { t } = await getI18n();

    return (
        <div className="min-h-dvh safe-area-page bg-[var(--color-bg-page)]">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
                <header className="space-y-2">
                    <h1 className="text-3xl font-bold text-[var(--text-primary)]">{t('legal.cookies.title')}</h1>
                    <p className="text-sm text-[var(--text-tertiary)]">{t('legal.cookies.lastUpdated')}</p>
                </header>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.cookies.cookies.title')}</h2>
                    <p>
                        {t('legal.cookies.cookies.body')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.cookies.storage.title')}</h2>
                    <p>
                        {t('legal.cookies.storage.body')}
                    </p>
                    <ul className="list-disc pl-5 space-y-2">
                        <li>
                            {t('legal.cookies.storage.item1Before')}<code>datalyst-swr-cache</code>{t('legal.cookies.storage.item1After')}
                        </li>
                        <li>
                            {t('legal.cookies.storage.item2')}
                        </li>
                        <li>
                            {t('legal.cookies.storage.item3')}
                        </li>
                        <li>
                            {t('legal.cookies.storage.item4')}
                        </li>
                        <li>
                            {t('legal.cookies.storage.item5Before')}
                            <Link className="text-[var(--color-accent)] hover:underline" href="/privacy">{t('legal.common.privacyPolicy')}</Link>
                            {t('legal.cookies.storage.item5After')}
                        </li>
                    </ul>
                    <p>
                        {t('legal.cookies.legacy')}
                    </p>
                </section>

                <section className="space-y-3 text-[var(--text-secondary)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('legal.cookies.managing.title')}</h2>
                    <p>
                        {t('legal.cookies.managing.body')}
                    </p>
                    <p>
                        {t('legal.cookies.managing.seePrivacyBefore')}<Link className="text-[var(--color-accent)] hover:underline" href="/privacy">{t('legal.common.privacyPolicy')}</Link>{t('legal.cookies.managing.seePrivacyAfter')}
                    </p>
                    <p>
                        {t('legal.cookies.managing.contactBefore')}<Link className="text-[var(--color-accent)] hover:underline" href="mailto:contato@medicinahub.com.br">contato@medicinahub.com.br</Link>
                        {t('legal.cookies.managing.contactAfter')}
                    </p>
                </section>
            </div>
        </div>
    );
}
