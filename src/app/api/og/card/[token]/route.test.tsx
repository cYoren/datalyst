// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ find: vi.fn(), allow: vi.fn(), locale: 'en' as 'en' | 'pt-BR' }));
vi.mock('@/services/share-card.service', () => ({
    findPublicShareCard: db.find,
    allowPublicShareCardRead: db.allow,
}));
vi.mock('@/i18n/server', async () => {
    const { makeTranslate } = await import('@/i18n/translate');
    return { getI18n: async () => ({ locale: db.locale, t: makeTranslate(db.locale) }) };
});
vi.mock('next/og', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    return {
        ImageResponse: class extends Response {
            constructor(element: Parameters<typeof renderToStaticMarkup>[0], options?: ResponseInit) {
                super(renderToStaticMarkup(element), options);
            }
        },
    };
});

import { GET } from './route';
import { hashShareToken } from '@/lib/timeline-share';

const TOKEN = 'e'.repeat(43);
const CREATED = new Date('2026-12-25T00:00:00.000Z');
const generic = { payload: { kind: 'correlation', n: 21, pValue: 0.004 }, createdAt: CREATED };
const request = (headers: Record<string, string> = {}) => new Request('http://localhost/api/og/card/x', { headers });
const call = (req = request()) => GET(req, { params: Promise.resolve({ token: TOKEN }) });

beforeEach(() => {
    vi.clearAllMocks();
    db.locale = 'en';
    db.allow.mockResolvedValue(true);
    db.find.mockResolvedValue(generic);
});

describe('share card Open Graph image', () => {
    it('answers 404 for an invalid token before reading or counting', async () => {
        const response = await GET(request(), { params: Promise.resolve({ token: 'short' }) });
        expect(response.status).toBe(404);
        expect(db.find).not.toHaveBeenCalled();
        expect(db.allow).not.toHaveBeenCalled();
    });

    it('answers 429 when the per-address limit is reached', async () => {
        db.allow.mockResolvedValue(false);
        const response = await call();
        expect(response.status).toBe(429);
        expect(db.find).not.toHaveBeenCalled();
    });

    it('answers 404 for a revoked, expired or consent-withdrawn card', async () => {
        db.find.mockResolvedValue(null);
        const response = await call();
        expect(response.status).toBe(404);
        expect(response.headers.get('X-Robots-Tag')).toContain('noindex');
    });

    it('renders a noindex card that always revalidates, varies by locale and includes locale in the ETag', async () => {
        const response = await call();
        const cacheControl = response.headers.get('cache-control');
        expect(cacheControl).toContain('public');
        expect(cacheControl).toContain('max-age=0');
        expect(cacheControl).toContain('s-maxage=0');
        expect(cacheControl).toContain('must-revalidate');
        expect(response.headers.get('etag')).toBe(`"${hashShareToken(TOKEN).slice(0, 16)}-${CREATED.getTime()}-en"`);
        expect(response.headers.get('Vary')).toBe('Accept-Language, Cookie, X-Datalyst-Locale');
        expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive');
        const markup = await response.text();
        expect(markup).toContain('A pattern in my own data');
        expect(markup).toContain('21 days');
        expect(markup).toContain('Track your own free');
        expect(markup).not.toContain('Sleep');
    });

    it('renders tracker names only when the owner opted in', async () => {
        db.find.mockResolvedValue({
            payload: { kind: 'correlation', n: 21, pValue: 0.004, names: ['Sleep', 'Energy'] },
            createdAt: CREATED,
        });
        const markup = await (await call()).text();
        expect(markup).toContain('A pattern between Sleep and Energy');
    });

    it('revalidates with 304 only while the card is still readable and the locale matches', async () => {
        const etag = `"${hashShareToken(TOKEN).slice(0, 16)}-${CREATED.getTime()}-en"`;
        const cached = await call(request({ 'If-None-Match': etag }));
        expect(cached.status).toBe(304);
        expect(db.find).toHaveBeenCalledTimes(1);

        // A different locale has a different validator and renders instead of 304.
        db.locale = 'pt-BR';
        const portuguese = await call(request({ 'If-None-Match': etag }));
        expect(portuguese.status).toBe(200);
        expect(portuguese.headers.get('etag')).toContain('-pt-BR"');
        db.locale = 'en';

        // A revalidation checks the row again, so a card revoked since the cache entry is a 404.
        db.find.mockResolvedValue(null);
        const revoked = await call(request({ 'If-None-Match': etag }));
        expect(revoked.status).toBe(404);
    });
});
