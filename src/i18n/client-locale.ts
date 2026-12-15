import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from './config';
import { localeFromLanguageTag } from './detect-locale';

/**
 * Locale for code that runs outside React (notifications, device helpers).
 * The cookie is the resolved choice; the device language is only a fallback
 * for the first launch before any page has rendered.
 */
export function clientLocale(): Locale {
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`));
    const value = match ? decodeURIComponent(match[1]) : null;
    if (isLocale(value)) return value;
  }
  if (typeof navigator !== 'undefined') {
    return localeFromLanguageTag(navigator.language) ?? DEFAULT_LOCALE;
  }
  return DEFAULT_LOCALE;
}
