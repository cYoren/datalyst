/**
 * Supported locales and the cookie that remembers an explicit choice.
 *
 * Datalyst ships two languages today: English for the rest of the world and
 * Brazilian Portuguese for Brazil. The locale is resolved per request (see
 * `detect-locale.ts`) and stored in a cookie only after it is known, so a
 * first visit needs no client round-trip.
 */
export const LOCALES = ['en', 'pt-BR'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** Explicit choice, written by the language switcher or the middleware. */
export const LOCALE_COOKIE = 'datalyst_locale';

/** Set by middleware so the first render sees the detected locale immediately. */
export const LOCALE_HEADER = 'x-datalyst-locale';

export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  'pt-BR': 'Português (Brasil)',
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** `lang` attribute for <html>, and for JSON-LD `inLanguage`. */
export function htmlLang(locale: Locale): string {
  return locale;
}

/** Open Graph spells locales with an underscore. */
export function openGraphLocale(locale: Locale): string {
  return locale === 'pt-BR' ? 'pt_BR' : 'en_US';
}

export function localeFromPathSegment(value: string | undefined | null): Locale | null {
  if (!value) return null;
  const normalized = value.toLowerCase();
  if (normalized === 'pt-br' || normalized === 'pt' || normalized === 'br') return 'pt-BR';
  if (normalized === 'en' || normalized === 'en-us' || normalized === 'en-gb') return 'en';
  return null;
}
