import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getSavedTheme } = vi.hoisted(() => ({ getSavedTheme: vi.fn() }));
vi.mock('@/lib/theme-preference', () => ({ getSavedTheme }));
vi.mock('next/font/google', () => ({ Archivo: () => ({ variable: '' }), Geist_Mono: () => ({ variable: '' }), Inter: () => ({ variable: '' }) }));
vi.mock('@/i18n/server', () => ({ getLocale: async () => 'en' }));
vi.mock('@/components/ui/CookieNotice', () => ({ CookieNotice: () => null }));
vi.mock('@/components/pwa/ServiceWorkerRegister', () => ({ ServiceWorkerRegister: () => null }));
vi.mock('@/components/analytics/CloudflareAnalytics', () => ({ CloudflareAnalytics: () => null }));
vi.mock('@/components/analytics/PostHogAnalytics', () => ({ PostHogAnalytics: () => null }));
vi.mock('@/components/auth/NativeAuthCallback', () => ({ NativeAuthCallback: () => null }));
vi.mock('@/components/native/NativeCheckinLink', () => ({ NativeCheckinLink: () => null }));
vi.mock('@/components/agent/WebMcpTools', () => ({ WebMcpTools: () => null }));
vi.mock('@/i18n/client', () => ({ I18nProvider: ({ children }: { children: React.ReactNode }) => children }));

import RootLayout, { generateViewport } from './layout';

describe('saved theme on the first server render', () => {
    beforeEach(() => getSavedTheme.mockReset());
    it.each(['LIGHT', 'DARK'] as const)('renders %s and matching browser chrome', async (theme) => {
        getSavedTheme.mockResolvedValue(theme);
        const html = renderToStaticMarkup(await RootLayout({ children: <main>Content</main> }));
        expect(html).toContain(`data-theme="${theme}"`);
        expect((await generateViewport()).themeColor).toBe(theme === 'LIGHT' ? '#f6f7f9' : '#121316');
    });
    it('uses system theme when no preference is saved', async () => {
        getSavedTheme.mockResolvedValue(undefined);
        const html = renderToStaticMarkup(await RootLayout({ children: <main>Content</main> }));
        expect(html).not.toContain('data-theme=');
        expect((await generateViewport()).themeColor).toEqual([
            { media: '(prefers-color-scheme: dark)', color: '#121316' },
            { media: '(prefers-color-scheme: light)', color: '#f6f7f9' },
        ]);
    });
});
