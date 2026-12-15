import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    ANALYTICS_STORAGE_KEY,
    APP_SLUG,
    DEVICE_ID_KEY,
    LIVE_STORE_VERSION,
    compareVersions,
    distinctId,
    entryKindForType,
    eventProperties,
    FIRST_VALUE_KEY,
    initAnalytics,
    isAnalyticsOptedOut,
    nativeVersionAllowsAnalytics,
    postHogAllowed,
    queuedEventsForTests,
    resetAnalyticsForTests,
    sanitizeProperties,
    scrubSdkEvent,
    screenForPath,
    setAnalyticsEnabled,
    trackEntryLogged,
    useAnalyticsClientForTests,
} from '@/lib/posthog';

const sdk = vi.hoisted(() => ({
    init: vi.fn(),
    capture: vi.fn(),
    opt_out_capturing: vi.fn(),
    opt_in_capturing: vi.fn(),
}));
vi.mock('posthog-js', () => ({ default: sdk }));

describe('postHogAllowed', () => {
    it('sends nothing when the project key is empty', () => {
        expect(postHogAllowed({ key: '', platform: 'web' })).toBe(false);
    });

    it('sends nothing on a self-hosted build', () => {
        expect(postHogAllowed({ key: 'phc_test', selfHosted: true, platform: 'web' })).toBe(false);
    });

    it('sends nothing when the person opted out', () => {
        expect(postHogAllowed({ key: 'phc_test', optedOut: true, platform: 'web' })).toBe(false);
    });

    it('sends from the website', () => {
        expect(postHogAllowed({ key: 'phc_test', platform: 'web' })).toBe(true);
    });

    it('never sends from the free-software F-Droid shell, even on a newer version', () => {
        expect(postHogAllowed({ key: 'phc_test', platform: 'android', nativeVersion: '9.9.9', fdroidShell: true })).toBe(false);
        expect(postHogAllowed({ key: 'phc_test', platform: 'android', nativeVersion: '9.9.9', fdroidShell: false })).toBe(true);
    });

    it('gates native shells on a version newer than the live store build', () => {
        expect(postHogAllowed({ key: 'phc_test', platform: 'ios', nativeVersion: LIVE_STORE_VERSION })).toBe(false);
        expect(postHogAllowed({ key: 'phc_test', platform: 'android', nativeVersion: '1.1.9' })).toBe(false);
        expect(postHogAllowed({ key: 'phc_test', platform: 'android', nativeVersion: '1.10.0' })).toBe(true);
        expect(postHogAllowed({ key: 'phc_test', platform: 'ios', nativeVersion: '2.0.0' })).toBe(true);
    });

    it('treats an unreadable native version as no', () => {
        expect(nativeVersionAllowsAnalytics(null)).toBe(false);
        expect(nativeVersionAllowsAnalytics('')).toBe(false);
        expect(postHogAllowed({ key: 'phc_test', platform: 'ios', nativeVersion: null })).toBe(false);
    });

    it('compares versions numerically, not as strings', () => {
        expect(compareVersions('1.10.0', '1.9.0')).toBe(1);
        expect(compareVersions('1.2', '1.2.0')).toBe(0);
        expect(compareVersions('1.1.9', '1.2.0')).toBe(-1);
    });
});

describe('sanitizeProperties', () => {
    it('keeps small enums and numbers', () => {
        expect(sanitizeProperties({ kind: 'scale', count: 3, ok: true, screen: 'data' })).toEqual({
            kind: 'scale',
            count: 3,
            ok: true,
            screen: 'data',
        });
    });

    it('drops anything that could identify a person or carry content', () => {
        const clean = sanitizeProperties({
            email: 'a@b.c',
            name: 'Migraine',
            note: 'woke up with pain',
            text: 'caffeine after 6pm',
            prompt: 'explain my pattern',
            transcript: 'hello',
            token: 'sk_live',
            value: 7,
        });
        expect(Object.keys(clean)).toEqual(['value']);
    });

    it('drops objects, arrays, long free text and system keys', () => {
        const clean = sanitizeProperties({
            nested: { a: 1 },
            list: ['a'],
            long: 'word '.repeat(40),
            $set: { email: 'a@b.c' },
            spaces: 'hello world',
        });
        expect(clean).toEqual({});
    });
});

describe('eventProperties', () => {
    it('always carries the app slug and the platform', () => {
        const properties = eventProperties({ kind: 'number' }, { platform: 'web', appVersion: '0.1.0', locale: 'en-US' });
        expect(properties.app).toBe(APP_SLUG);
        expect(properties.platform).toBe('web');
        expect(properties.app_version).toBe('0.1.0');
        expect(properties.locale).toBe('en-US');
        expect(properties.$process_person_profile).toBe(false);
    });

    it('cannot have the app slug overwritten by a call site', () => {
        expect(eventProperties({ app: 'other' }, { platform: 'ios' }).app).toBe(APP_SLUG);
    });

    it('sends no blocked key even when a call site passes one', () => {
        const properties = eventProperties(
            { kind: 'scale', name: 'Sleep', note: 'bad night' },
            { platform: 'web' },
        );
        expect(Object.keys(properties).some((key) => /name|note|email|text/i.test(key))).toBe(false);
    });
});

describe('scrubSdkEvent (what posthog-js sends)', () => {
    it('keeps the SDK properties the request needs, including the project token', () => {
        const event = {
            event: 'entry_logged',
            properties: {
                token: 'phc_sx9WGohUgpXpR6xg4MbA8PrCDTJvCGTgaGbfUzaPJKt6',
                $pathname: '/dashboard',
                $lib: 'web',
                kind: 'scale',
            },
        };
        const scrubbed = scrubSdkEvent(event)?.properties as Record<string, unknown>;
        expect(scrubbed.token).toBe('phc_sx9WGohUgpXpR6xg4MbA8PrCDTJvCGTgaGbfUzaPJKt6');
        expect(scrubbed.$pathname).toBe('/dashboard');
        expect(scrubbed.$lib).toBe('web');
        expect(scrubbed.kind).toBe('scale');
        // The shared context is added for SDK-internal events that never pass through track().
        expect(eventProperties(undefined, { platform: 'web' }).app).toBe(APP_SLUG);
        expect(scrubbed.platform).toBe('web');
    });

    it('strips query strings and fragments from the SDK URL properties', () => {
        const event = {
            event: '$pageview',
            properties: {
                token: 'phc_test',
                $current_url: 'https://datalyst.one/data?date=2026-11-01&openEdit=1#chart',
                $initial_current_url: 'https://datalyst.one/share/abc123?utm=x',
                $referrer: 'https://example.com/path?q=secret#frag',
                $initial_referrer: 'https://example.com/other?x=1',
                $session_entry_url: 'https://datalyst.one/lab?tab=result',
                $session_entry_referrer: 'https://example.com/from?y=2',
            },
        };
        const properties = scrubSdkEvent(event)?.properties as Record<string, string>;
        expect(properties.$current_url).toBe('https://datalyst.one/data');
        expect(properties.$initial_current_url).toBe('https://datalyst.one/share');
        expect(properties.$referrer).toBe('https://example.com/path');
        expect(properties.$initial_referrer).toBe('https://example.com/other');
        expect(properties.$session_entry_url).toBe('https://datalyst.one/lab');
        expect(properties.$session_entry_referrer).toBe('https://example.com/from');
        expect(properties.token).toBe('phc_test');
    });

    it('normalizes an identifier-bearing path to its first segment, keeping the token', () => {
        const event = {
            properties: {
                token: 'phc_test',
                // A share link opens an experiment result without authentication.
                $pathname: '/share/abc123secret',
                $current_url: 'https://datalyst.one/share/abc123secret?utm=x#top',
                $session_entry_url: 'https://datalyst.one/share/abc123secret',
            },
        };
        const properties = scrubSdkEvent(event)?.properties as Record<string, string>;
        expect(properties.$pathname).toBe('/share');
        expect(properties.$current_url).toBe('https://datalyst.one/share');
        expect(properties.$session_entry_url).toBe('https://datalyst.one/share');
        expect(properties.token).toBe('phc_test');
    });

    it('drops an email address that arrived in a utm value', () => {
        const event = {
            properties: {
                token: 'phc_test',
                utm_content: 'a.person@example.com',
                $current_url: 'https://datalyst.one/?utm_content=a.person@example.com',
            },
        };
        const properties = scrubSdkEvent(event)?.properties as Record<string, string>;
        expect(properties.utm_content).toBeUndefined();
        expect(properties.token).toBe('phc_test');
        // The URL loses the whole query, so no address survives there either.
        expect(properties.$current_url).toBe('https://datalyst.one/');
    });

    it('scrubs the nested objects the SDK attaches, at every level', () => {
        const event = {
            properties: {
                token: 'phc_test',
                $pathname: '/data',
                surface: 'today',
                $set_once: {
                    utm_content: 'a.person@example.com',
                    utm_term: 'migraine',
                    ph_keyword: 'migraine diary',
                    $initial_utm_content: 'a.person@example.com',
                    plan: 'free',
                },
                $initial_campaign_params: { utm_campaign: 'launch', $search_engine_keyword: 'migraine diary' },
                $initial_person_info: {
                    r: 'https://google.com/search?q=x',
                    u: 'https://datalyst.one/?utm_content=e@f.co',
                },
            },
        };
        const properties = scrubSdkEvent(event)?.properties as Record<string, unknown>;
        const serialized = JSON.stringify(properties);

        // No address, no query string, no keyword survives anywhere in the payload.
        expect(serialized).not.toContain('@');
        expect(serialized).not.toContain('?');
        expect(serialized.toLowerCase()).not.toContain('migraine');
        expect(serialized).not.toContain('utm_term');
        expect(serialized).not.toContain('ph_keyword');
        expect(serialized).not.toContain('search_engine_keyword');

        // Attribution and safe person properties stay.
        expect((properties.$initial_campaign_params as Record<string, unknown>).utm_campaign).toBe('launch');
        expect((properties.$set_once as Record<string, unknown>).plan).toBe('free');
        expect((properties.$initial_person_info as Record<string, unknown>).r).toBe('https://google.com/search');
        expect((properties.$initial_person_info as Record<string, unknown>).u).toBe('https://datalyst.one/');
        // The ingestion token is never removed.
        expect(properties.token).toBe('phc_test');
    });

    it('leaves an event without properties alone', () => {
        expect(scrubSdkEvent(null)).toBeNull();
        const bare: { properties?: Record<string, unknown> | null } = {};
        expect(scrubSdkEvent(bare)).toBe(bare);
    });
});

describe('screenForPath', () => {
    it('maps routes to a closed list of screen names', () => {
        expect(screenForPath('/')).toBe('home');
        expect(screenForPath('/dashboard')).toBe('today');
        expect(screenForPath('/data')).toBe('data');
        expect(screenForPath('/habits/abc123')).toBe('trackers');
    });

    it('never carries a query string, a date or a share token', () => {
        expect(screenForPath('/data?date=2026-11-01&openEdit=1')).toBe('data');
        expect(screenForPath('/share/abc123secret')).toBe('share');
        expect(screenForPath('/lab/xyz')).toBe('lab');
    });

    it('calls anything unknown "other"', () => {
        expect(screenForPath('/some/new/place')).toBe('other');
    });
});

describe('entryKindForType', () => {
    it('reduces the four value shapes to one enum', () => {
        expect(entryKindForType('SCALE_0_10')).toBe('scale');
        expect(entryKindForType('NUMERIC')).toBe('number');
        expect(entryKindForType('BOOLEAN')).toBe('boolean');
        expect(entryKindForType('CATEGORY')).toBe('category');
        expect(entryKindForType(undefined)).toBe('number');
    });
});

describe('the anonymous id', () => {
    beforeEach(() => {
        localStorage.clear();
        resetAnalyticsForTests();
    });

    it('keeps the web id in memory and stores an install id only for native shells', () => {
        const web = distinctId('web');
        expect(web).toMatch(/^[\w-]{8,64}$/);
        expect(localStorage.getItem(DEVICE_ID_KEY)).toBeNull();
        expect(distinctId('web')).toBe(web);

        const ios = distinctId('ios');
        expect(localStorage.getItem(DEVICE_ID_KEY)).toBe(ios);
        expect(distinctId('ios')).toBe(ios);
        expect(ios).not.toBe(web);
    });
});

describe('the opt-out switch', () => {
    beforeEach(() => {
        localStorage.clear();
        resetAnalyticsForTests();
    });

    it('defaults to on', () => {
        expect(isAnalyticsOptedOut()).toBe(false);
    });

    it('stops queueing events once it is off, keeping only the decision', () => {
        setAnalyticsEnabled(false);
        trackEntryLogged('scale');
        expect(queuedEventsForTests()).toEqual(['settings_analytics_opt_out']);
        expect(localStorage.getItem(ANALYTICS_STORAGE_KEY)).toBe('off');
        expect(isAnalyticsOptedOut()).toBe(true);
    });

    it('leaves no first_value marker while the person is opted out', () => {
        setAnalyticsEnabled(false);
        trackEntryLogged('scale');
        expect(localStorage.getItem(FIRST_VALUE_KEY)).toBeNull();
        // Turning it back on and logging again still reports the device's first value.
        resetAnalyticsForTests();
        localStorage.setItem(ANALYTICS_STORAGE_KEY, 'on');
        trackEntryLogged('scale');
        expect(queuedEventsForTests()).toEqual(['entry_logged', 'first_value']);
    });

    it('writes the first_value marker only once the SDK accepts the event', () => {
        const sent: Array<{ event: string; properties?: Record<string, unknown> }> = [];
        useAnalyticsClientForTests({ capture: (event, properties) => void sent.push({ event, properties }) });

        trackEntryLogged('scale');

        expect(localStorage.getItem(FIRST_VALUE_KEY)).toBe('sent');
        expect(sent.map((entry) => entry.event)).toEqual(['entry_logged', 'first_value']);
        expect(sent[0].properties?.app).toBe(APP_SLUG);
        expect(Object.keys(sent[0].properties ?? {}).some((key) => /name|note|email/i.test(key))).toBe(false);

        trackEntryLogged('scale');
        expect(sent.map((entry) => entry.event)).toEqual(['entry_logged', 'first_value', 'entry_logged']);
    });

    it('queues first_value only once before the SDK loads', () => {
        resetAnalyticsForTests();
        trackEntryLogged('scale');
        expect(queuedEventsForTests()).toEqual(['entry_logged', 'first_value']);
        trackEntryLogged('scale');
        expect(queuedEventsForTests()).toEqual(['entry_logged', 'first_value', 'entry_logged']);
    });

    it('keeps the opt-out in memory when storage refuses to read or write', async () => {
        const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
        Object.defineProperty(window, 'localStorage', {
            configurable: true,
            get() {
                throw new Error('storage blocked');
            },
        });
        try {
            sdk.capture.mockClear();
            sdk.opt_out_capturing.mockClear();
            sdk.init.mockClear();

            const loading = initAnalytics();
            // The person turns it off while the chunk is loading, and the write fails.
            setAnalyticsEnabled(false);
            const started = await loading;

            expect(isAnalyticsOptedOut()).toBe(true);
            expect(started).toBe(true);
            expect(sdk.opt_out_capturing).toHaveBeenCalled();
            expect(sdk.capture).toHaveBeenCalledTimes(1);
            expect(sdk.capture).toHaveBeenCalledWith(
                'settings_analytics_opt_out',
                expect.objectContaining({ app: APP_SLUG }),
                { send_instantly: true },
            );
            expect(sdk.capture.mock.calls.some((call) => call[0] === 'app_opened')).toBe(false);

            // Nothing else goes out for the rest of this visit, even with no stored choice.
            sdk.capture.mockClear();
            trackEntryLogged('scale');
            expect(sdk.capture).not.toHaveBeenCalled();
        } finally {
            if (descriptor) Object.defineProperty(window, 'localStorage', descriptor);
        }
    });

    it('sends the opt-out decision and stops when the switch flips during the SDK load', async () => {
        sdk.capture.mockClear();
        sdk.opt_out_capturing.mockClear();
        sdk.init.mockClear();

        const loading = initAnalytics();
        // The switch flips while import('posthog-js') is still in flight.
        setAnalyticsEnabled(false);
        const started = await loading;

        expect(started).toBe(true);
        expect(sdk.init).toHaveBeenCalled();
        expect(sdk.opt_out_capturing).toHaveBeenCalled();
        expect(sdk.capture).toHaveBeenCalledTimes(1);
        expect(sdk.capture).toHaveBeenCalledWith(
            'settings_analytics_opt_out',
            expect.objectContaining({ app: APP_SLUG }),
            { send_instantly: true },
        );
        // A visit that opted out never reports app_opened or the queue it had collected.
        expect(sdk.capture.mock.calls.some((call) => call[0] === 'app_opened')).toBe(false);
        expect(queuedEventsForTests()).toEqual([]);
    });
});
