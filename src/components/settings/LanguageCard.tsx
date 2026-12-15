'use client';

import { Card } from '@/components/ui/Card';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { useT } from '@/i18n/client';

/**
 * Language choice on Settings. The country detection covers the first visit;
 * this is how someone overrides it, for example a Brazilian living abroad.
 */
export function LanguageCard() {
  const t = useT();

  return (
    <Card className="mt-6 space-y-4 p-6 paper-lift">
      <div>
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          {t('settings.language.title')}
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t('settings.language.description')}
        </p>
      </div>
      <LanguageSwitcher variant="full" />
    </Card>
  );
}
