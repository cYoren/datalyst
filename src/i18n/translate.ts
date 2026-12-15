import { DEFAULT_LOCALE, type Locale } from './config';
import { messages } from './messages';
import type { Messages, TVars } from './messages/types';

export type Translate = (key: string, vars?: TVars) => string;

const MISSING = new Set<string>();

/**
 * Interpolates `{name}` placeholders and picks a plural variant when the
 * message defines `<key>.one` / `<key>.other` and `vars.count` is a number.
 *
 * Missing keys return the key itself (never an empty string), so a screen is
 * still readable and the gap is visible in review. Development logs once per
 * key to keep the console usable.
 */
export function translate(messagesForLocale: Messages, key: string, vars?: TVars): string {
  let value = messagesForLocale[key];

  if (vars && typeof vars.count === 'number' && Number.isFinite(vars.count)) {
    const variantKey = `${key}.${vars.count === 1 ? 'one' : 'other'}`;
    const variant = messagesForLocale[variantKey];
    if (variant !== undefined) value = variant;
  }

  if (value === undefined) {
    if (process.env.NODE_ENV !== 'production' && !MISSING.has(key)) {
      MISSING.add(key);
      console.warn(`[i18n] missing message: ${key}`);
    }
    return key;
  }

  if (!vars) return value;

  return value.replace(/\{(\w+)\}/g, (match, name: string) => {
    const replacement = vars[name];
    return replacement === undefined ? match : String(replacement);
  });
}

export function makeTranslate(locale: Locale): Translate {
  const dictionary = messages[locale] ?? messages[DEFAULT_LOCALE];
  return (key, vars) => translate(dictionary, key, vars);
}

export function dictionaryFor(locale: Locale): Messages {
  return messages[locale] ?? messages[DEFAULT_LOCALE];
}
