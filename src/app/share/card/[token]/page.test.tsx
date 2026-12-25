import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ read: vi.fn(), find: vi.fn() }));
vi.mock('@/services/share-card.service', () => ({
    readPublicShareCard: mocks.read,
    findPublicShareCard: mocks.find,
}));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); } }));

import ShareCardPage, { generateMetadata } from './page';

const TOKEN = 'd'.repeat(43);

async function html() {
    return renderToStaticMarkup(await ShareCardPage({ params: Promise.resolve({ token: TOKEN }) }));
}

beforeEach(() => {
    vi.clearAllMocks();
    const payload = { kind: 'correlation' as const, n: 21, pValue: 0.004 };
    mocks.read.mockResolvedValue({ payload, createdAt: new Date('2026-12-25T00:00:00.000Z') });
    mocks.find.mockResolvedValue({ payload, createdAt: new Date('2026-12-25T00:00:00.000Z') });
});

describe('public share card page', () => {
    it('shows the generic result and the signup CTA with a share button', async () => {
        const markup = await html();
        expect(markup).toContain('A pattern in my own data');
        expect(markup).toContain('Track your own free');
        expect(markup).toContain('Share');
        expect(markup).toContain('21 days');
        expect(markup).not.toContain('Energy');
    });

    it('shows tracker names only when the stored payload carries them', async () => {
        const payload = { kind: 'correlation' as const, n: 21, pValue: 0.004, names: ['Sleep', 'Energy'] as [string, string] };
        mocks.read.mockResolvedValue({ payload, createdAt: new Date() });
        const markup = await html();
        expect(markup).toContain('A pattern between Sleep and Energy');
    });

    it('renders a streak card', async () => {
        const payload = { kind: 'streak' as const, currentStreak: 27, totalDays: 142 };
        mocks.read.mockResolvedValue({ payload, createdAt: new Date() });
        const markup = await html();
        expect(markup).toContain('27 days in a row');
        expect(markup).toContain('142 days logged in total.');
    });

    it('answers 404 for an unknown token', async () => {
        mocks.read.mockResolvedValue(null);
        await expect(html()).rejects.toThrow('NOT_FOUND');
    });

    it('uses a generic page title and canonical link without health details', async () => {
        const payload = { kind: 'correlation' as const, n: 21, pValue: 0.004, names: ['Sleep', 'Energy'] as [string, string] };
        mocks.find.mockResolvedValue({ payload, createdAt: new Date() });
        const metadata = await generateMetadata({ params: Promise.resolve({ token: TOKEN }) });
        expect(metadata.title).toBe('A result shared with Datalyst');
        expect(JSON.stringify(metadata)).not.toContain('Sleep');
        expect(metadata.alternates?.canonical).toContain(`/share/card/${TOKEN}`);
        expect(metadata.openGraph?.images).toEqual([`https://www.datalyst.one/api/og/card/${TOKEN}`]);
    });
});
