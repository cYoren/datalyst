import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';

async function load() {
    vi.resetModules();
    const [analytics, posthog] = await Promise.all([
        import('./CloudflareAnalytics'),
        import('@/lib/posthog'),
    ]);
    return { ...analytics, ...posthog };
}

const beacon = () => document.querySelector('script[data-datalyst-cf-beacon]');

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
});

describe('Cloudflare analytics beacon', () => {
    it('reports to our zone on Datalyst Cloud', async () => {
        vi.stubEnv('NEXT_PUBLIC_DATALYST_SELF_HOSTED', '');
        vi.stubEnv('NEXT_PUBLIC_CF_ANALYTICS_TOKEN', '');
        const { analyticsToken } = await load();
        expect(analyticsToken()).toContain('d69cc2f5c8084ac482d86cb4637f9b2a');
    });

    it('sends nothing from a self-hosted install with no token of its own', async () => {
        vi.stubEnv('NEXT_PUBLIC_DATALYST_SELF_HOSTED', '1');
        vi.stubEnv('NEXT_PUBLIC_CF_ANALYTICS_TOKEN', '');
        const { analyticsToken } = await load();
        expect(analyticsToken()).toBeNull();
    });

    it('lets an operator point it at their own account, or turn it off', async () => {
        vi.stubEnv('NEXT_PUBLIC_DATALYST_SELF_HOSTED', '1');
        vi.stubEnv('NEXT_PUBLIC_CF_ANALYTICS_TOKEN', 'theirs');
        const { analyticsToken } = await load();
        expect(analyticsToken()).toBe('theirs');

        vi.stubEnv('NEXT_PUBLIC_CF_ANALYTICS_TOKEN', 'off');
        expect(analyticsToken()).toBeNull();
    });

    it('adds the beacon when analytics is allowed', async () => {
        vi.stubEnv('NEXT_PUBLIC_DATALYST_SELF_HOSTED', '');
        vi.stubEnv('NEXT_PUBLIC_CF_ANALYTICS_TOKEN', 'their-token');
        const { CloudflareAnalytics } = await load();
        render(<CloudflareAnalytics />);
        await waitFor(() => expect(beacon()).not.toBeNull());
        expect(beacon()?.getAttribute('src')).toContain('static.cloudflareinsights.com');
        expect(beacon()?.getAttribute('data-cf-beacon')).toContain('their-token');
    });

    it('renders nothing when the person opted out', async () => {
        vi.stubEnv('NEXT_PUBLIC_DATALYST_SELF_HOSTED', '');
        vi.stubEnv('NEXT_PUBLIC_CF_ANALYTICS_TOKEN', 'their-token');
        window.localStorage.setItem('datalyst:usage-analytics', 'off');
        const { CloudflareAnalytics } = await load();
        render(<CloudflareAnalytics />);
        // Give the async gate a chance to resolve before asserting the absence.
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(beacon()).toBeNull();
    });

    it('removes the beacon when the switch is turned off without a reload', async () => {
        vi.stubEnv('NEXT_PUBLIC_DATALYST_SELF_HOSTED', '');
        vi.stubEnv('NEXT_PUBLIC_CF_ANALYTICS_TOKEN', 'their-token');
        const { CloudflareAnalytics, setAnalyticsEnabled } = await load();
        render(<CloudflareAnalytics />);
        await waitFor(() => expect(beacon()).not.toBeNull());

        setAnalyticsEnabled(false);
        await waitFor(() => expect(beacon()).toBeNull());
    });

    it('sends nothing for a self-hosted install with no token of its own', async () => {
        vi.stubEnv('NEXT_PUBLIC_DATALYST_SELF_HOSTED', '1');
        vi.stubEnv('NEXT_PUBLIC_CF_ANALYTICS_TOKEN', '');
        const { CloudflareAnalytics } = await load();
        render(<CloudflareAnalytics />);
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(beacon()).toBeNull();
    });

    it('reports to an operator-owned token when one is configured', async () => {
        vi.stubEnv('NEXT_PUBLIC_DATALYST_SELF_HOSTED', '1');
        vi.stubEnv('NEXT_PUBLIC_CF_ANALYTICS_TOKEN', 'their-token');
        const { CloudflareAnalytics } = await load();
        render(<CloudflareAnalytics />);
        await waitFor(() => expect(beacon()).not.toBeNull());
        expect(beacon()?.getAttribute('data-cf-beacon')).toContain('their-token');
    });

    it('still respects the switch on a self-hosted install', async () => {
        vi.stubEnv('NEXT_PUBLIC_DATALYST_SELF_HOSTED', '1');
        vi.stubEnv('NEXT_PUBLIC_CF_ANALYTICS_TOKEN', 'their-token');
        window.localStorage.setItem('datalyst:usage-analytics', 'off');
        const { CloudflareAnalytics } = await load();
        render(<CloudflareAnalytics />);
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(beacon()).toBeNull();
    });
});
