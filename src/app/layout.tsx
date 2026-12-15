import type { Metadata, Viewport } from "next";
import { Archivo, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { CookieNotice } from "@/components/ui/CookieNotice";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { CloudflareAnalytics } from "@/components/analytics/CloudflareAnalytics";
import { PostHogAnalytics } from "@/components/analytics/PostHogAnalytics";
import { NativeAuthCallback } from "@/components/auth/NativeAuthCallback";
import { NativeCheckinLink } from "@/components/native/NativeCheckinLink";
import { WebMcpTools } from "@/components/agent/WebMcpTools";
import { I18nProvider } from "@/i18n/client";
import { getLocale } from "@/i18n/server";
import { makeTranslate } from "@/i18n/translate";
import { htmlLang, openGraphLocale } from "@/i18n/config";
import { BRAND, siteOrigin } from "@/lib/brand";
import { getSavedTheme } from "@/lib/theme-preference";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = makeTranslate(locale);

  return {
    title: t("common.meta.title"),
    description: t("common.meta.description"),
    keywords: locale === "pt-BR"
      ? ["rastreador de sintomas", "rastreador de hábitos", "diário de saúde", "enxaqueca", "sono", "humor", "biohacking", "quantified self", "autoconhecimento", "experimento pessoal"]
      : ["symptom tracker", "habit tracker", "symptom and habit tracker", "health tracker", "migraine tracker", "sleep tracker", "mood tracker", "biohacking tracker", "biohacking app", "quantified self", "self experimentation", "personal health log"],
    authors: [{ name: "Datalyst" }],
    creator: "Datalyst",
    verification: {
      other: {
        "msvalidate.01": "DFE132ECE62D3F6AC2E582289D8C75EF",
        "yandex-verification": "0a5c19e07a126e5b",
      },
    },
    manifest: "/manifest.json",
    metadataBase: new URL(siteOrigin()),
    openGraph: {
      type: "website",
      locale: openGraphLocale(locale),
      siteName: "Datalyst",
      url: siteOrigin(),
      title: t("common.meta.title"),
      description: t("common.meta.ogDescription"),
    },
    twitter: {
      card: "summary_large_image",
      title: t("common.meta.title"),
      description: t("common.meta.tagline"),
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: "Datalyst",
    },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      ],
      apple: [
        { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const theme = await getSavedTheme();
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor: theme === "LIGHT" ? "#f6f7f9" : theme === "DARK" ? "#121316" : [
      { media: "(prefers-color-scheme: dark)", color: "#121316" },
      { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    ],
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const t = makeTranslate(locale);

  const theme = await getSavedTheme();

  return (
    <html lang={htmlLang(locale)} data-theme={theme} suppressHydrationWarning>
      <body className={`${archivo.variable} ${inter.variable} ${geistMono.variable}`} suppressHydrationWarning>
        <I18nProvider locale={locale}>
          <NativeAuthCallback />
          <NativeCheckinLink />
          <WebMcpTools />
          <ServiceWorkerRegister />
          <CloudflareAnalytics />
          <PostHogAnalytics />
          {children}
          <CookieNotice />
        </I18nProvider>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'Organization',
                  '@id': `${siteOrigin()}/#organization`,
                  name: BRAND.name,
                  url: siteOrigin(),
                  logo: { '@type': 'ImageObject', url: `${siteOrigin()}/icon-512.png`, width: 512, height: 512 },
                  description: t("common.meta.description"),
                  email: 'support@datalyst.one',
                  sameAs: ['https://github.com/cYoren/datalyst'],
                  address: { '@type': 'PostalAddress', addressCountry: 'BR' },
                  areaServed: 'Worldwide',
                  contactPoint: {
                    '@type': 'ContactPoint',
                    email: 'support@datalyst.one',
                    contactType: 'customer support',
                  },
                },
                {
                  '@type': 'WebSite',
                  '@id': `${siteOrigin()}/#website`,
                  url: siteOrigin(),
                  name: BRAND.name,
                  description: t("common.meta.description"),
                  publisher: { '@id': `${siteOrigin()}/#organization` },
                  inLanguage: htmlLang(locale),
                  dateModified: '2026-11-11',
                },
                {
                  '@type': 'SoftwareApplication',
                  '@id': `${siteOrigin()}/#app`,
                  name: BRAND.name,
                  description: BRAND.shortPitch,
                  url: siteOrigin(),
                  publisher: { '@id': `${siteOrigin()}/#organization` },
                  applicationCategory: 'HealthApplication',
                  operatingSystem: 'Web, iOS, Android',
                  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
                  featureList: [
                    'Symptom logging',
                    'Habit logging',
                    'Correlations between habits and symptoms',
                    'Personal history and charts',
                    'Randomized personal experiments',
                    'Biohacking and quantified self tracking',
                  ],
                },
              ],
            }).replace(/</g, '\\u003c'),
          }}
        />
      </body>
    </html>
  );
}
