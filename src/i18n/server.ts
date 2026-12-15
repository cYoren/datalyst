import { cookies, headers } from 'next/headers';
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from './config';
import { resolveLocale } from './detect-locale';
import { dictionaryFor, makeTranslate, type Translate } from './translate';

/**
 * Locale for the current request.
 *
 * The proxy writes the resolved locale to both a request header and a cookie.
 * The header is what makes the very first render correct, before the browser
 * has had a chance to send the cookie back; the cookie is what keeps the
 * choice stable afterwards.
 *
 * Both readers throw outside a request scope (a unit test rendering a page
 * directly, or a script calling a page function). Falling back to detection
 * over an empty `Headers` keeps those callers working and renders English
 * instead of crashing.
 */
export async function getLocale(): Promise<Locale> {
  let cookie: string | undefined;
  try {
    const store = await cookies();
    cookie = store.get(LOCALE_COOKIE)?.value;
  } catch {
    // No request scope: fall through to headers/default.
  }
  if (isLocale(cookie)) return cookie;

  let requestHeaders: Headers = new Headers();
  try {
    requestHeaders = await headers();
  } catch {
    // No request scope: `resolveLocale` falls back to the default locale.
  }
  const fromProxy = requestHeaders.get('x-datalyst-locale');
  if (isLocale(fromProxy)) return fromProxy;

  return resolveLocale({ cookie, headers: requestHeaders });
}

export async function getT(): Promise<Translate> {
  return makeTranslate(await getLocale());
}

/** Convenience pair for server components. */
export async function getI18n(): Promise<{ locale: Locale; t: Translate }> {
  const locale = await getLocale();
  return { locale, t: makeTranslate(locale) };
}

/**
 * Messages for a locale, ready to hand to the client provider.
 * Default locale is exported too so a typo cannot produce an empty screen.
 */
export function messagesFor(locale: Locale) {
  return dictionaryFor(locale ?? DEFAULT_LOCALE);
}
