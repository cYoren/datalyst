'use client';

import React, { useState } from 'react';
import { Check, Globe } from 'lucide-react';
import { LOCALES, LOCALE_COOKIE, LOCALE_LABELS, type Locale } from '@/i18n/config';
import { useI18n, useT } from '@/i18n/client';
import { cn } from '@/lib/utils';

/** One year. The middleware only writes a default; this is the explicit choice. */
const ONE_YEAR = 60 * 60 * 24 * 365;

export function setLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  document.documentElement.lang = locale;
  // A full reload is deliberate: server components, metadata and the client
  // provider all read the cookie at render time.
  window.location.reload();
}

/**
 * Segmented English / Português control.
 *
 * `full` is used on Settings, where each option gets its own row and the
 * currently detected language is explained. `compact` fits the landing footer
 * and the auth screens.
 */
export function LanguageSwitcher({
  variant = 'compact',
  className,
}: {
  variant?: 'compact' | 'full';
  className?: string;
}) {
  const { locale } = useI18n();
  const t = useT();
  const [pending, setPending] = useState<Locale | null>(null);

  if (variant === 'full') {
    return (
      <div className={cn('grid gap-2', className)}>
        {LOCALES.map((option) => {
          const selected = option === locale;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              disabled={pending !== null}
              onClick={() => {
                setPending(option);
                setLocaleCookie(option);
              }}
              className={cn(
                'flex min-h-[48px] items-center justify-between rounded-[var(--radius-button)] border px-4 py-3 text-left transition-colors',
                selected
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--text-primary)]'
                  : 'border-[var(--color-border)] text-[var(--text-secondary)] hover:bg-[var(--color-bg-subtle)]',
              )}
            >
              <span className="flex items-center gap-3">
                <Globe className="h-4 w-4" aria-hidden="true" />
                <span className="font-medium">{LOCALE_LABELS[option]}</span>
              </span>
              {selected && <Check className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />}
            </button>
          );
        })}
        <p className="text-xs text-[var(--text-tertiary)]">{t('common.language.auto')}</p>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={t('common.language.label')}
      className={cn('inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] p-1', className)}
    >
      {LOCALES.map((option) => {
        const selected = option === locale;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            disabled={pending !== null}
            onClick={() => {
              setPending(option);
              setLocaleCookie(option);
            }}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-medium transition-colors',
              selected
                ? 'bg-[var(--color-text-primary)] text-[var(--color-on-accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            )}
          >
            {LOCALE_LABELS[option]}
          </button>
        );
      })}
    </div>
  );
}
