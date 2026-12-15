import { DEFAULT_LOCALE, isLocale, type Locale } from './config';

/**
 * Country headers set by the platforms Datalyst runs on:
 * - `cf-ipcountry` — Cloudflare Workers (the production deployment)
 * - `x-vercel-ip-country` — Vercel, in case the app is previewed there
 * - `x-country-code` — a generic proxy convention
 *
 * The header is authoritative when present: the product requirement is
 * "Brazil gets Portuguese, everywhere else gets English", not "the browser
 * happens to prefer Portuguese". The browser language is the fallback for
 * local development and self-hosted installs, which have no geo header.
 */
const COUNTRY_HEADERS = ['cf-ipcountry', 'x-vercel-ip-country', 'x-country-code'] as const;

export function countryFromHeaders(headers: Headers): string | null {
  for (const name of COUNTRY_HEADERS) {
    const value = headers.get(name)?.trim().toUpperCase();
    // Cloudflare uses XX for unknown/Tor and T1 for Tor. Neither is Brazil.
    if (value && value !== 'XX' && value !== 'T1') return value;
  }
  return null;
}

/**
 * Reads the first meaningful language tag from an Accept-Language header.
 * `pt-BR,pt;q=0.9,en;q=0.8` -> `pt`; `en-US,en;q=0.9` -> `en`.
 */
export function primaryLanguage(acceptLanguage: string | null | undefined): string | null {
  if (!acceptLanguage) return null;
  const first = acceptLanguage
    .split(',')
    .map((part) => part.trim().split(';')[0]?.trim().toLowerCase())
    .find((tag) => Boolean(tag) && tag !== '*');
  return first ?? null;
}

export function localeFromLanguageTag(tag: string | null | undefined): Locale | null {
  if (!tag) return null;
  if (tag === 'pt' || tag.startsWith('pt-')) return 'pt-BR';
  if (tag === 'en' || tag.startsWith('en-')) return 'en';
  return null;
}

/**
 * Resolve the locale for a request.
 *
 * Order:
 * 1. an explicit cookie (the language switcher, or what middleware stored)
 * 2. the edge country header: Brazil -> pt-BR, any other country -> en
 * 3. Accept-Language: Portuguese -> pt-BR, otherwise en
 *
 * The same function runs in middleware and in server components, so the first
 * HTML response and every later render agree without a client-side flash.
 */
export function resolveLocale(input: {
  cookie?: string | null;
  headers: Headers;
}): Locale {
  const { cookie, headers } = input;
  if (isLocale(cookie)) return cookie;

  const country = countryFromHeaders(headers);
  if (country) return country === 'BR' ? 'pt-BR' : 'en';

  const language = localeFromLanguageTag(primaryLanguage(headers.get('accept-language')));
  return language ?? DEFAULT_LOCALE;
}
