'use client';

import { useEffect, useState } from 'react';
import { isAnalyticsOptedOut, setAnalyticsEnabled } from '@/lib/posthog';
import { useT } from '@/i18n/client';

/**
 * Settings > Privacy and consent: the one switch for anonymous usage analytics.
 *
 * Default on, stored on this device only, and it takes effect immediately: turning it off
 * sends one last event (`settings_analytics_opt_out`) and then stops the SDK. Nothing that a
 * person logs is ever part of it (`src/lib/posthog.ts`).
 */
export function AnalyticsToggle() {
    const t = useT();
    const [enabled, setEnabled] = useState(true);
    const [ready, setReady] = useState(false);

    // Read the stored choice after mount, so the server HTML and the first client render agree.
    useEffect(() => {
        // localStorage is client-only, so this read has to happen after hydration.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setEnabled(!isAnalyticsOptedOut());
        setReady(true);
    }, []);

    const toggle = (next: boolean) => {
        setEnabled(next);
        setAnalyticsEnabled(next);
    };

    return (
        <label className="flex items-start gap-3 text-sm text-[var(--text-secondary)]">
            <input
                type="checkbox"
                className="mt-1 h-11 w-11 rounded border-[var(--color-border)] accent-[var(--color-accent)]"
                checked={enabled}
                disabled={!ready}
                onChange={(event) => toggle(event.target.checked)}
            />
            <span>
                {t('settings.analytics.body')}
            </span>
        </label>
    );
}
