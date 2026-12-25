// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ find: vi.fn() }));
vi.mock('@/services/share-card.service', () => ({ findPublicShareCard: db.find }));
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

const TOKEN = 'e'.repeat(43);

beforeEach(() => vi.clearAllMocks());

describe('share card Open Graph image', () => {
    it('answers 404 for an unknown token', async () => {
        db.find.mockResolvedValue(null);
        const response = await GET(new Request('http://localhost/api/og/card/x'), { params: Promise.resolve({ token: TOKEN }) });
        expect(response.status).toBe(404);
    });

    it('renders a private, uncached card with the generic result and signup line', async () => {
        db.find.mockResolvedValue({
            payload: { kind: 'correlation', n: 21, pValue: 0.004 },
            createdAt: new Date('2026-12-25T00:00:00.000Z'),
        });
        const response = await GET(new Request('http://localhost/api/og/card/x'), { params: Promise.resolve({ token: TOKEN }) });
        expect(response.headers.get('cache-control')).toContain('no-store');
        const markup = await response.text();
        expect(markup).toContain('A pattern in my own data');
        expect(markup).toContain('21 days');
        expect(markup).toContain('Track your own free');
    });
});
