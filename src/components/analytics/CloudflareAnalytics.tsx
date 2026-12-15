'use client';

import { useEffect, useState } from 'react';
import { SELF_HOSTED } from '@/lib/self-hosted';
import { ANALYTICS_CHANGED_EVENT, ANALYTICS_STORAGE_KEY, analyticsAllowed } from '@/lib/posthog';

/**
 * Cloudflare Web Analytics beacon for datalyst.one.
 *
 * Cloudflare's automatic injection only rewrites HTML served by an origin, so it
 * never reaches pages rendered inside a Worker. This emits the same snippet from
 * the document instead.
 *
 * Set NEXT_PUBLIC_CF_ANALYTICS_TOKEN to override the zone token, or to "off" to
 * turn tracking off for this site.
 *
 * The beacon is a third-party analytics path, so it obeys the same decision as every
 * other one (`analyticsAllowed`: the Settings switch and the native version gate). It is
 * added only while that decision allows it, and removed when the switch flips, so an
 * opt-out takes effect without a reload.
 */
const DEFAULT_TOKEN = "d69cc2f5c8084ac482d86cb4637f9b2a";

/**
 * The zone token to report to, or null for no beacon at all.
 *
 * A self-hosted install belongs to whoever runs it, so it never reports to us:
 * with no token of its own it renders nothing. Cloud keeps the zone token as a
 * fallback, because an empty value in the build environment must not silently
 * disable analytics for the site we own.
 */
export function analyticsToken(): string | null {
  const configured = process.env.NEXT_PUBLIC_CF_ANALYTICS_TOKEN?.trim();
  if (configured === "off") return null;
  if (configured) return configured;
  return SELF_HOSTED ? null : DEFAULT_TOKEN;
}

const BEACON_SELECTOR = 'script[data-datalyst-cf-beacon]';

export function CloudflareAnalytics() {
  const token = analyticsToken();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;

    const sync = () => {
      void analyticsAllowed().then((next) => {
        if (active) setAllowed(next);
      });
    };

    sync();
    // A switch flipped in this tab fires the custom event; another tab fires `storage`.
    const onChanged = () => sync();
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === ANALYTICS_STORAGE_KEY) sync();
    };
    window.addEventListener(ANALYTICS_CHANGED_EVENT, onChanged);
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.removeEventListener(ANALYTICS_CHANGED_EVENT, onChanged);
      window.removeEventListener('storage', onStorage);
    };
  }, [token]);

  useEffect(() => {
    if (!token || !allowed) return;
    if (document.querySelector(BEACON_SELECTOR)) return;

    const script = document.createElement('script');
    script.type = 'module';
    script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    script.dataset.cfBeacon = JSON.stringify({ token });
    script.setAttribute('data-datalyst-cf-beacon', '');
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, [token, allowed]);

  return null;
}
