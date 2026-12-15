/**
 * Anonymous product analytics through PostHog.
 *
 * Funnels and retention only. Nothing a person logs ever leaves through here: no tracker or
 * symptom name, no value, no note, no experiment text, no AI prompt or answer. Every event is
 * an event name plus small enums and counts, and `sanitizeProperties` drops anything that
 * looks like content even when a call site makes a mistake.
 *
 * Off switches, fastest first:
 *   1. Reset the project API key in PostHog (Project settings > API key). Every installed
 *      build is rejected immediately; no release needed.
 *   2. Set POSTHOG_PROJECT_KEY below to '' and ship. The module then does nothing at all.
 *   3. Delete this file, `src/components/analytics/PostHogAnalytics.tsx` and its import in
 *      `src/app/layout.tsx`. The remaining `track(...)` calls become no-ops at build time.
 *
 * It also stays silent when: the build is self-hosted (`NEXT_PUBLIC_DATALYST_SELF_HOSTED=1`),
 * the person turned the toggle off in Settings, the page runs inside the free-software F-Droid
 * shell (its User-Agent carries DatalystFDroid), or the page runs inside a native shell whose
 * version is not newer than the build already live in the stores (see LIVE_STORE_VERSION).
 */

import { Capacitor } from '@capacitor/core';
import { SELF_HOSTED } from '@/lib/self-hosted';

/** Project API key: public by design (write-only ingestion), same as a Sentry DSN. */
export const POSTHOG_PROJECT_KEY = 'phc_sx9WGohUgpXpR6xg4MbA8PrCDTJvCGTgaGbfUzaPJKt6';
export const POSTHOG_HOST = 'https://us.i.posthog.com';

/** Every event carries this, so one project can hold more than one product later. */
export const APP_SLUG = 'datalyst';

/**
 * The native build currently live in the stores (`native-version.json`, 1.2.0 / 38).
 *
 * The iOS and Android shells load the live site, so a deploy is an over-the-air change for
 * everyone who already installed the app. A shell sends analytics only when its own native
 * version is newer than this line: bump it with each store release, and installed users stay
 * untouched until they update the app themselves.
 */
export const LIVE_STORE_VERSION = '1.2.0';

/** Settings > Privacy and consent. One localStorage flag; absent means opt-in (default on). */
export const ANALYTICS_STORAGE_KEY = 'datalyst:usage-analytics';
/**
 * Fired on `window` whenever the switch changes. The `storage` event only reaches other
 * tabs, so a component that has to react in the tab where the switch was flipped needs this.
 */
export const ANALYTICS_CHANGED_EVENT = 'datalyst:analytics-changed';
export const DEVICE_ID_KEY = 'datalyst:analytics-device';
export const FIRST_VALUE_KEY = 'datalyst:analytics-first-value';

export type AnalyticsEvent =
    | 'app_opened'
    | 'onboarding_started'
    | 'onboarding_completed'
    | 'first_value'
    | 'entry_logged'
    | 'insight_viewed'
    | 'connected_app_linked'
    | 'export_started'
    | 'screen_viewed'
    | 'signup_click'
    | 'settings_analytics_opt_out';

export type AnalyticsPlatform = 'web' | 'ios' | 'android';

export interface AnalyticsGate {
    key?: string;
    selfHosted?: boolean;
    optedOut?: boolean;
    platform?: AnalyticsPlatform;
    /** True for the free-software Android shell (its User-Agent carries DatalystFDroid). */
    fdroidShell?: boolean;
    /** The native shell's own version string, or null when it cannot be read. */
    nativeVersion?: string | null;
}

/** Numeric, segment by segment: "1.10.0" is newer than "1.9.0", "1.2.0" equals "1.2.0". */
export function compareVersions(a: string, b: string): number {
    const left = a.split('.').map((part) => Number.parseInt(part, 10) || 0);
    const right = b.split('.').map((part) => Number.parseInt(part, 10) || 0);
    for (let i = 0; i < Math.max(left.length, right.length); i++) {
        const diff = (left[i] ?? 0) - (right[i] ?? 0);
        if (diff !== 0) return diff < 0 ? -1 : 1;
    }
    return 0;
}

/**
 * A native shell may send only when its version is newer than the live store build. An
 * unreadable version is "no": sending to a build we cannot identify is the mistake rule 9 of
 * the rollout brief exists to prevent.
 */
export function nativeVersionAllowsAnalytics(
    version: string | null | undefined,
    liveVersion: string = LIVE_STORE_VERSION,
): boolean {
    if (!version) return false;
    return compareVersions(version, liveVersion) > 0;
}

/** The one decision about whether anything is sent. Pure, so a test can prove each switch. */
export function postHogAllowed(gate: AnalyticsGate = {}): boolean {
    const key = gate.key ?? POSTHOG_PROJECT_KEY;
    if (!key) return false;
    if (gate.selfHosted ?? SELF_HOSTED) return false;
    if (gate.optedOut) return false;
    // The F-Droid build never sends analytics, even when it is pointed at Datalyst Cloud.
    if (gate.fdroidShell) return false;
    const platform = gate.platform ?? 'web';
    if (platform === 'web') return true;
    return nativeVersionAllowsAnalytics(gate.nativeVersion);
}

/**
 * Keys that would mean we are carrying something the person wrote or something that
 * identifies them. Rule 1 of the rollout brief; kept here so one place can be audited.
 */
const BLOCKED_KEY = /(email|name|token|password|secret|message|text|query|prompt|content|transcript|note)/i;

/** Values copied out of a URL (`utm_content`, `epik`, ...) can be an address; never send one. */
const EMAIL_LIKE = /[^\s@]+@[^\s@]+\.[^\s@]+/;

/** A value we are willing to send: a short token, a finite number or a boolean. */
const SAFE_STRING = /^[\w.:+-]{0,64}$/;

function isSafeValue(value: unknown): value is string | number | boolean {
    if (typeof value === 'boolean') return true;
    if (typeof value === 'number') return Number.isFinite(value);
    if (typeof value === 'string') return SAFE_STRING.test(value);
    return false;
}

/**
 * Keep only small enums and numbers. Anything object-shaped, free text, or named like a
 * person/content field is dropped rather than truncated: a dropped property is a missing
 * chart, a kept one could be a health value.
 */
export function sanitizeProperties(input: Record<string, unknown> | null | undefined): Record<string, string | number | boolean> {
    const clean: Record<string, string | number | boolean> = {};
    if (!input) return clean;
    for (const [key, value] of Object.entries(input)) {
        if (!key || key.startsWith('$')) continue;
        if (BLOCKED_KEY.test(key)) continue;
        if (!isSafeValue(value)) continue;
        clean[key] = typeof value === 'string' ? value.slice(0, 64) : value;
    }
    return clean;
}

/**
 * The last thing that happens to an event before posthog-js sends it.
 *
 * The SDK nests campaign and search data in objects (`$set`, `$set_once`,
 * `$initial_campaign_params`, `$initial_person_info` {r, u}), so every plain object is walked,
 * not only the top level. At every level:
 *
 * 1. Free-text campaign values are dropped: `utm_term`, `utm_content`, the ad click ids, and
 *    the search terms `ph_keyword` / `$search_engine_keyword` (the phrase typed into Google,
 *    which can be a symptom). Their `$initial_` copies go too.
 * 2. A string that looks like an email is dropped: a link can carry `utm_content=<email>`.
 * 3. A URL keeps only its origin and first path segment, so a query string, a fragment or an
 *    identifier cannot ride along: `$pathname` `/share/<slug>` becomes `/share`, because that
 *    slug opens a shared experiment result without authentication.
 *
 * `token` (the project key the SDK stamps on every event) and the rest of the SDK properties
 * survive: filtering them by name rejects the whole batch. The shared context is added here
 * too, because SDK-generated events (`$opt_in`, `$opt_out`) never pass through `track()`.
 */
export function scrubSdkEvent<T extends { properties?: Record<string, unknown> | null } | null>(event: T): T {
    if (!event || !event.properties) return event;
    const properties = scrubSdkProperties(event.properties as Record<string, unknown>);
    properties.app ??= APP_SLUG;
    properties.platform ??= platform;
    const language = locale();
    if (language) properties.locale ??= language;
    return { ...event, properties } as T;
}

/**
 * Campaign and search values the SDK copies out of the URL. `utm_source`, `utm_medium` and
 * `utm_campaign` stay (attribution); the free-text ones never leave.
 */
const DROPPED_SDK_KEY = /^(utm_term|utm_content|gclid|gad_source|gbraid|wbraid|fbclid|msclkid|dclid|ttclid|twclid|li_fat_id|igshid|mc_cid|mc_eid|rdt_cid|epik|sccid|irclid|_kx|ph_keyword|search_engine_keyword|keyword)$/i;

function scrubSdkProperties(input: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input)) {
        if (DROPPED_SDK_KEY.test(key.replace(/^\$(initial_)?/, ''))) continue;
        if (typeof value === 'string') {
            // A URL is shortened first: that already removes a query string that could carry an
            // address, and keeps the page. Any other string that looks like an email is dropped.
            if (/^https?:\/\//i.test(value)) {
                out[key] = shortenUrl(value);
                continue;
            }
            if (EMAIL_LIKE.test(value)) continue;
            out[key] = /pathname$/i.test(key) ? firstSegmentPath(value) : value;
            continue;
        }
        // A nested campaign object is scrubbed too; arrays of scalars are left as they are.
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            out[key] = scrubSdkProperties(value as Record<string, unknown>);
            continue;
        }
        out[key] = value;
    }
    return out;
}

/** `https://datalyst.one/share/abc?x=1#top` -> `https://datalyst.one/share`. */
function shortenUrl(value: string): string {
    const url = value.match(/^(https?:\/\/[^/?#]+)(\/[^?#]*)?/i);
    if (!url) return value;
    return url[1] + (url[2] ? firstSegmentPath(url[2]) : '');
}

/** `/share/abc123?x=1` -> `/share`; `/` stays `/`. The only path shape we ever send. */
function firstSegmentPath(pathname: string): string {
    const segment = pathname.split(/[?#]/)[0].split('/').filter(Boolean)[0];
    return segment ? `/${segment}` : '/';
}

/** The properties every event carries, merged last so a call site cannot overwrite them. */
export function eventProperties(
    properties: Record<string, unknown> | null | undefined,
    context: { platform: AnalyticsPlatform; appVersion?: string | null; locale?: string | null },
): Record<string, string | number | boolean> {
    return {
        ...sanitizeProperties(properties),
        app: APP_SLUG,
        platform: context.platform,
        ...(context.appVersion ? { app_version: context.appVersion } : {}),
        ...(context.locale ? { locale: context.locale } : {}),
        // Anonymous events only: no person profile is created or merged.
        $process_person_profile: false,
    };
}

/** Screen names are a closed vocabulary, so no URL, id or query string is ever sent. */
export function screenForPath(pathname: string): string {
    const first = pathname.split('?')[0].split('#')[0].split('/').filter(Boolean)[0] ?? '';
    const screens: Record<string, string> = {
        '': 'home',
        dashboard: 'today',
        data: 'data',
        lab: 'lab',
        levels: 'levels',
        habits: 'trackers',
        settings: 'settings',
        logs: 'logs',
        onboarding: 'onboarding',
        connect: 'connect',
        login: 'signin',
        register: 'signup',
        privacy: 'privacy',
        terms: 'terms',
        cookies: 'cookies',
        conditions: 'conditions',
        extension: 'extension',
        contact: 'contact',
        docs: 'docs',
        share: 'share',
        verify: 'verify',
        about: 'about',
    };
    return screens[first] ?? 'other';
}

/** The app's subvariable types, reduced to the four value shapes we count. */
export function entryKindForType(type: string | null | undefined): 'scale' | 'number' | 'boolean' | 'category' {
    if (type === 'SCALE_0_10') return 'scale';
    if (type === 'BOOLEAN') return 'boolean';
    if (type === 'CATEGORY') return 'category';
    return 'number';
}

function storage(): Storage | null {
    try {
        if (typeof window === 'undefined' || !window.localStorage) return null;
        return window.localStorage;
    } catch {
        return null;
    }
}

/**
 * The switch, read from this visit's memory first and the stored choice second.
 *
 * Storage can refuse (private mode, a blocked getter, a full quota). Without the memory flag an
 * opt-out made while the SDK was loading would vanish, and initialization would then treat the
 * person as opted in and send everything. The flag is what `send`, `track` and `startAnalytics`
 * all consult, so turning it off takes effect for the current visit whatever storage does.
 */
export function isAnalyticsOptedOut(): boolean {
    if (optedOutInMemory) return true;
    try {
        return storage()?.getItem(ANALYTICS_STORAGE_KEY) === 'off';
    } catch {
        return false;
    }
}

/**
 * The anonymous id an event is filed under.
 *
 * Website: memory only, so one browser profile cannot be followed across visits or reloads
 * (brief rule 7: "in memory" for websites). Native shell: one id per install in localStorage,
 * which is what an app is allowed to keep and what makes install-scoped retention meaningful.
 */
export function distinctId(forPlatform: AnalyticsPlatform, store: Storage | null = storage()): string {
    if (forPlatform === 'web' || !store) return memoryDeviceId ??= newDeviceId();
    try {
        const existing = store.getItem(DEVICE_ID_KEY);
        if (existing && /^[\w-]{8,64}$/.test(existing)) return existing;
    } catch {
        /* fall through to a fresh id */
    }
    const fresh = newDeviceId();
    try {
        store.setItem(DEVICE_ID_KEY, fresh);
    } catch {
        /* memory-only for this visit */
    }
    return fresh;
}

function newDeviceId(): string {
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

type PostHogClient = {
    capture: (event: string, properties?: Record<string, unknown>, options?: { send_instantly?: boolean }) => unknown;
    opt_out_capturing: () => void;
    opt_in_capturing: () => void;
};

let client: PostHogClient | null = null;
let starting: Promise<boolean> | null = null;
let started = false;
/** What the gate decided for this visit: still loading, open, or refused. */
let gate: 'pending' | 'open' | 'closed' = 'pending';
let platform: AnalyticsPlatform = 'web';
let appVersion: string | null = null;
let openedReported = false;
/** The web's anonymous id: memory only, so no visitor is followed across visits. */
let memoryDeviceId: string | null = null;
/** The switch, for this visit only. Survives a storage that refuses to read or write. */
let optedOutInMemory = false;
/** Set once a `first_value` is queued or sent this visit, so it is reported at most once. */
let firstValuePending = false;
/** Events fired before the SDK finished loading, flushed once it does (max 20). */
const pending: Array<{ event: AnalyticsEvent; properties: Record<string, unknown>; instant: boolean }> = [];

function locale(): string | null {
    try {
        return typeof navigator !== 'undefined' ? navigator.language || null : null;
    } catch {
        return null;
    }
}

function send(event: AnalyticsEvent, properties: Record<string, unknown>, instant = false): void {
    if (!client || isAnalyticsOptedOut()) return;
    try {
        client.capture(event, eventProperties(properties, { platform, appVersion, locale: locale() }), {
            send_instantly: instant,
        });
        // Only an accepted `first_value` means the device is in the activation funnel. Marking
        // it earlier would drop an opted-out or gated device from the funnel for good.
        if (event === 'first_value') markFirstValue();
    } catch {
        /* analytics must never break the app */
    }
}

/** Fire and forget. No-ops before the SDK is ready, then queues at most 20 events. */
export function track(event: AnalyticsEvent, properties: Record<string, unknown> = {}, options: { instant?: boolean } = {}): void {
    if (started) {
        send(event, properties, options.instant);
        return;
    }
    if (gate === 'closed' || isAnalyticsOptedOut()) return;
    if (pending.length >= 20) return;
    pending.push({ event, properties, instant: Boolean(options.instant) });
}

export function trackScreen(pathname: string): void {
    track('screen_viewed', { screen: screenForPath(pathname) });
}

function firstValueReported(): boolean {
    if (firstValuePending) return true;
    try {
        return storage()?.getItem(FIRST_VALUE_KEY) === 'sent';
    } catch {
        return false;
    }
}

function markFirstValue(): void {
    firstValuePending = true;
    try {
        storage()?.setItem(FIRST_VALUE_KEY, 'sent');
    } catch {
        /* without storage it is reported once per visit at worst, which is fine */
    }
}

/**
 * One logged value. `kind` is the value's shape, never the tracker's name or the value.
 * Also reports `first_value` the first time this device saves anything, but the marker is
 * written only when the SDK accepts that event (see `send`).
 */
export function trackEntryLogged(kind: 'scale' | 'number' | 'boolean' | 'category'): void {
    track('entry_logged', { kind });
    // A refused gate or an opt-out means the event above went nowhere: leave no marker behind.
    if (gate === 'closed' || isAnalyticsOptedOut()) return;
    if (firstValueReported()) return;
    // Held in memory until `send` confirms it, so an opted-out or gated visit leaves no trace
    // and the next accepted check-in still reports the device's first value.
    firstValuePending = true;
    track('first_value', { kind });
}

/** Turn the switch off (or on). Sent before the switch flips, so the opt-out is countable. */
export function setAnalyticsEnabled(enabled: boolean): void {
    if (!enabled) track('settings_analytics_opt_out', {}, { instant: true });
    // Set before the write, so a refused localStorage cannot undo the person's choice.
    optedOutInMemory = !enabled;
    try {
        storage()?.setItem(ANALYTICS_STORAGE_KEY, enabled ? 'on' : 'off');
    } catch {
        /* the in-memory SDK state below still applies for this visit */
    }
    if (enabled) {
        try {
            client?.opt_in_capturing();
        } catch {
            /* nothing loaded yet */
        }
        // A visit that started opted out resolved initAnalytics() to false; let it try again.
        if (!started) {
            starting = null;
            gate = 'pending';
        }
        void initAnalytics();
        announceAnalyticsChange();
        return;
    }
    // The decision event is the one event an opt-out is allowed to send, and it may still be
    // waiting for the SDK chunk. Keep it; everything collected before the switch is dropped.
    const decision = pending.filter((entry) => entry.event === 'settings_analytics_opt_out');
    pending.length = 0;
    pending.push(...decision);
    firstValuePending = false;
    try {
        client?.opt_out_capturing();
    } catch {
        /* nothing to stop */
    }
    announceAnalyticsChange();
}

/** Let every listener in this tab re-read the switch (`storage` does not fire in this document). */
function announceAnalyticsChange(): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new Event(ANALYTICS_CHANGED_EVENT));
}

/**
 * The analytics gate without the SDK: the person's switch and the native version rule that
 * `startAnalytics` applies, resolved once. Any other analytics transport (the Cloudflare
 * beacon) asks this before it sends anything, so there is one decision.
 *
 * The deployment part of `postHogAllowed` is answered by the token instead: a self-hosted
 * build carries no zone token of ours (`analyticsToken`), and an operator who configured
 * their own token has chosen to report to their own account. The switches that must still
 * hold are the person's opt-out and the native version rule.
 */
export async function analyticsAllowed(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    if (isAnalyticsOptedOut()) return false;
    const shell = await nativeShell();
    return postHogAllowed({
        platform: shell.platform,
        nativeVersion: shell.version,
        fdroidShell: shell.fdroid,
        selfHosted: false,
    });
}

async function nativeShell(): Promise<{ platform: AnalyticsPlatform; version: string | null; fdroid: boolean }> {
    // MainActivity appends DatalystFDroid to the User-Agent in the fdroid flavor only.
    const fdroid = typeof navigator !== 'undefined' && /DatalystFDroid/i.test(navigator.userAgent);
    let native = false;
    let nativePlatform: AnalyticsPlatform = 'android';
    try {
        native = Capacitor.isNativePlatform();
        nativePlatform = Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
    } catch {
        return { platform: 'web', version: null, fdroid };
    }
    if (!native) return { platform: 'web', version: null, fdroid };
    try {
        const { App } = await import('@capacitor/app');
        const info = await App.getInfo();
        return { platform: nativePlatform, version: info.version ?? null, fdroid };
    } catch {
        // A native shell whose version we cannot read sends nothing (see the gate).
        return { platform: nativePlatform, version: null, fdroid };
    }
}

/**
 * Load the SDK once, if every switch allows it. Resolves true when events will be sent.
 * Safe to call on every render; only the first call does work.
 */
export function initAnalytics(): Promise<boolean> {
    if (starting) return starting;
    starting = startAnalytics().then((allowed) => {
        gate = allowed ? 'open' : 'closed';
        if (!allowed) {
            // Nothing can be delivered this visit: keep neither the queue nor a pending marker.
            pending.length = 0;
            firstValuePending = false;
        }
        return allowed;
    });
    return starting;
}

async function startAnalytics(): Promise<boolean> {
    return (async () => {
        if (typeof window === 'undefined') return false;
        if (!POSTHOG_PROJECT_KEY || SELF_HOSTED) return false;
        if (isAnalyticsOptedOut()) return false;

        const shell = await nativeShell();
        platform = shell.platform;
        appVersion = shell.version;
        if (!postHogAllowed({ platform, nativeVersion: shell.version, fdroidShell: shell.fdroid })) return false;

        try {
            const { default: posthog } = await import('posthog-js');
            posthog.init(POSTHOG_PROJECT_KEY, {
                api_host: POSTHOG_HOST,
                ui_host: 'https://us.posthog.com',
                // Cookieless: nothing on disk from the SDK itself, so no cookie banner.
                persistence: 'memory',
                autocapture: false,
                disable_session_recording: true,
                disable_surveys: true,
                capture_pageview: false,
                capture_pageleave: false,
                person_profiles: 'never',
                advanced_disable_flags: true,
                bootstrap: { distinctID: distinctId(platform), isIdentifiedID: false },
                // Last line of defence: no URL leaves with a query string or a fragment.
                // The SDK's own properties are kept: `token` and `$pathname` are required.
                before_send: scrubSdkEvent,
            });
            client = posthog as unknown as PostHogClient;
            started = true;

            // The switch can flip while the chunk is still downloading. Re-read it now that the
            // client exists, send the decision it queued, and never send app_opened or the rest
            // of the queue for a visit that has opted out.
            if (isAnalyticsOptedOut()) {
                const decision = pending.find((entry) => entry.event === 'settings_analytics_opt_out');
                pending.length = 0;
                firstValuePending = false;
                try {
                    if (decision) {
                        posthog.capture(
                            decision.event,
                            eventProperties(decision.properties, { platform, appVersion, locale: locale() }),
                            { send_instantly: true },
                        );
                    }
                } catch {
                    /* the decision is best effort; the stored switch is what stops tracking */
                }
                try {
                    posthog.opt_out_capturing();
                } catch {
                    /* nothing to stop */
                }
                return true;
            }

            if (!openedReported) {
                openedReported = true;
                send('app_opened', {});
            }
            for (const next of pending.splice(0)) send(next.event, next.properties, next.instant);
            return true;
        } catch {
            return false;
        }
    })();
}

/** Test helper: a stand-in SDK, so the accepted path (and its marker) can be exercised. */
export function useAnalyticsClientForTests(fake: {
    capture: (event: string, properties?: Record<string, unknown>, options?: { send_instantly?: boolean }) => unknown;
} | null): void {
    if (!fake) {
        client = null;
        started = false;
        gate = 'pending';
        return;
    }
    client = { opt_out_capturing() { /* noop */ }, opt_in_capturing() { /* noop */ }, ...fake };
    started = true;
    gate = 'open';
}

/** Test helper: the event names still waiting for the SDK to load. */
export function queuedEventsForTests(): AnalyticsEvent[] {
    return pending.map((entry) => entry.event);
}

/** Test helper: forget the loaded SDK and the gate results. */
export function resetAnalyticsForTests(): void {
    client = null;
    starting = null;
    started = false;
    gate = 'pending';
    platform = 'web';
    appVersion = null;
    openedReported = false;
    firstValuePending = false;
    memoryDeviceId = null;
    optedOutInMemory = false;
    pending.length = 0;
}
