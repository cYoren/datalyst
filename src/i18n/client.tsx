'use client';

import React, { createContext, useContext, useMemo } from 'react';
import { enUS, ptBR as ptBRLocale } from 'date-fns/locale';
import type { Locale } from './config';
import { makeTranslate, type Translate } from './translate';

interface I18nValue {
  locale: Locale;
  t: Translate;
  /** date-fns locale object, for `format(date, pattern, { locale })`. */
  dateLocale: typeof enUS;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatDate: (value: Date | number, options?: Intl.DateTimeFormatOptions) => string;
}

const dateLocales: Record<Locale, typeof enUS> = {
  en: enUS,
  'pt-BR': ptBRLocale,
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const value = useMemo<I18nValue>(
    () => ({
      locale,
      t: makeTranslate(locale),
      dateLocale: dateLocales[locale] ?? enUS,
      formatNumber: (input, options) => new Intl.NumberFormat(locale, options).format(input),
      formatDate: (input, options) => new Intl.DateTimeFormat(locale, options).format(input),
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error('useI18n must be used inside <I18nProvider>');
  }
  return value;
}

/**
 * The common case: `const t = useT()` and then `t('key')`.
 * A fallback keeps isolated tests and Storybook-style renders working without
 * mounting the provider.
 */
export function useT(): Translate {
  const value = useContext(I18nContext);
  return value?.t ?? makeTranslate('en');
}
