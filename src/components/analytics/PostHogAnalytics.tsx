'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { initAnalytics, trackScreen } from '@/lib/posthog';

/**
 * Starts the anonymous usage analytics once per visit, then reports each screen as a name
 * from a closed list (`src/lib/posthog.ts`). Renders nothing.
 *
 * A pathname never reaches PostHog: `screen_viewed` carries `screen: 'data'`, not
 * `/data?date=2026-11-01`, and `/share/<token>` is just `share`.
 */
export function PostHogAnalytics() {
    const pathname = usePathname();

    useEffect(() => {
        let active = true;
        void initAnalytics().then((enabled) => {
            if (enabled && active) trackScreen(pathname);
        });
        return () => {
            active = false;
        };
    }, [pathname]);

    return null;
}
