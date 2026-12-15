'use client';

import Link from 'next/link';
import type { ComponentProps, MouseEvent } from 'react';
import { track, type AnalyticsEvent } from '@/lib/posthog';

type Props = ComponentProps<typeof Link> & {
    /** The conversion this link is: `signup_click`, `checkout_click`, ... */
    event: AnalyticsEvent;
    /** Small enums only, e.g. `{ location: 'hero' }`. Never form contents. */
    properties?: Record<string, string | number | boolean>;
};

/**
 * A `next/link` that reports one event when clicked. Used on the public pages, where the link
 * itself is the conversion and there is nothing else to observe.
 */
export function TrackedLink({ event, properties, onClick, ...rest }: Props) {
    const handleClick = (clickEvent: MouseEvent<HTMLAnchorElement>) => {
        track(event, properties);
        onClick?.(clickEvent);
    };
    return <Link {...rest} onClick={handleClick} />;
}
