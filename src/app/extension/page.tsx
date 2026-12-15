import type { Metadata } from 'next';
import Link from 'next/link';
import { canonicalUrl, siteOrigin, withCanonical } from '@/lib/brand';
import { getI18n } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return withCanonical('/extension', {
    title: t('extension.meta.title'),
    description: t('extension.meta.description'),
    keywords: [
      t('extension.meta.keyword1'),
      t('extension.meta.keyword2'),
      t('extension.meta.keyword3'),
      t('extension.meta.keyword4'),
      t('extension.meta.keyword5'),
    ],
    openGraph: {
      title: t('extension.og.title'),
      description: t('extension.og.description'),
      url: canonicalUrl('/extension'),
      type: 'website',
    },
  });
}

export default async function ExtensionPage() {
  const { t } = await getI18n();
  const origin = siteOrigin();

  const FAQ = [
    {
      q: t('extension.faq.q1'),
      a: t('extension.faq.a1'),
    },
    {
      q: t('extension.faq.q2'),
      a: t('extension.faq.a2'),
    },
    {
      q: t('extension.faq.q3'),
      a: t('extension.faq.a3'),
    },
  ];

  return (
    <div className="min-h-dvh safe-area-page bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)]">
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-10">
        <header className="space-y-4">
          <Link href="/" className="text-sm text-[var(--color-violet)] hover:underline">
            {t('extension.back')}
          </Link>
          <h1 className="text-4xl font-bold tracking-tight">
            {t('extension.title')}
          </h1>
          <p className="text-lg text-[var(--color-text-secondary)]">
            {t('extension.ledeBefore')}<kbd className="px-2 py-0.5 rounded bg-[var(--color-bg-card)] border border-[var(--color-control-border)] text-sm font-mono">
              Alt+Shift+D
            </kbd>{t('extension.ledeAfter')}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/settings#connect-ai"
              className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[var(--color-violet)] text-[var(--color-on-accent)] font-semibold text-sm hover:opacity-90"
            >
              {t('extension.ctaKey')}
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-control-border)] text-sm font-medium hover:border-[var(--color-text-primary)]"
            >
              {t('extension.ctaAccount')}
            </Link>
          </div>
        </header>

        <section className="grid sm:grid-cols-2 gap-4">
          <div className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-5 space-y-2">
            <h2 className="font-semibold text-base">{t('extension.feature1.title')}</h2>
            <p className="text-sm text-[var(--color-text-secondary)]">
              {t('extension.feature1.body')}
            </p>
          </div>
          <div className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-5 space-y-2">
            <h2 className="font-semibold text-base">{t('extension.feature2.title')}</h2>
            <p className="text-sm text-[var(--color-text-secondary)]">
              {t('extension.feature2.body')}
            </p>
          </div>
          <div className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-5 space-y-2">
            <h2 className="font-semibold text-base">{t('extension.feature3.title')}</h2>
            <p className="text-sm text-[var(--color-text-secondary)]">
              {t('extension.feature3.body')}
            </p>
          </div>
          <div className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-5 space-y-2">
            <h2 className="font-semibold text-base">{t('extension.feature4.title')}</h2>
            <p className="text-sm text-[var(--color-text-secondary)]">
              {t('extension.feature4.body')}
            </p>
          </div>
        </section>

        <section className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-6 space-y-4">
          <h2 className="text-xl font-semibold">{t('extension.setup.title')}</h2>
          <ol className="list-decimal list-inside space-y-2 text-sm text-[var(--color-text-secondary)]">
            <li>
              {t('extension.setup.step1Before')}<Link href="/register" className="text-[var(--color-violet)] hover:underline">
                datalyst.one
              </Link>{t('extension.setup.step1After')}
            </li>
            <li>
              {t('extension.setup.step2Before')}<Link href="/settings#connect-ai" className="text-[var(--color-violet)] hover:underline">
                {t('extension.setup.step2Link')}
              </Link>{t('extension.setup.step2Middle')}<strong>{t('extension.setup.step2Strong')}</strong>{t('extension.setup.step2After')}
            </li>
            <li>
              {t('extension.setup.step3Before')}<code className="font-mono text-xs">Alt+Shift+D</code>{t('extension.setup.step3After')}
            </li>
          </ol>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">{t('extension.faq.title')}</h2>
          <div className="space-y-3">
            {FAQ.map((item) => (
              <div key={item.q} className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-5 space-y-1.5">
                <h3 className="font-medium text-base">{item.q}</h3>
                <p className="text-sm text-[var(--color-text-secondary)]">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'SoftwareApplication',
                name: t('extension.jsonld.name'),
                applicationCategory: 'HealthApplication',
                operatingSystem: 'Chrome, Firefox, Safari, Edge',
                url: canonicalUrl('/extension'),
                publisher: { '@type': 'Organization', name: 'Datalyst', url: origin },
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
                description: t('extension.jsonld.description'),
              },
              {
                '@type': 'FAQPage',
                mainEntity: FAQ.map((item) => ({
                  '@type': 'Question',
                  name: item.q,
                  acceptedAnswer: { '@type': 'Answer', text: item.a },
                })),
              },
            ],
          }).replace(/</g, '\\u003c'),
        }}
      />
    </div>
  );
}
