// @vitest-environment node
/**
 * The insights cache is compared against the inputs and the reader's language.
 *
 * A cached pattern carries medication labels, so the same numbers in another language must
 * recompute once instead of serving English names to a Portuguese account. An account with no data
 * still short-circuits on the `0:` fingerprint rather than running the engine.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
    user: vi.fn(),
    cacheFind: vi.fn(),
    cacheUpsert: vi.fn(),
    sourceVersion: vi.fn(),
    correlations: vi.fn(),
    locale: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: { id: 'owner' } }, error: null }) },
    }),
}));
vi.mock('@/lib/prisma', () => ({ prisma: {
    insightsCache: { findUnique: mock.cacheFind, upsert: mock.cacheUpsert },
} }));
vi.mock('@/services/stats.service', () => ({ StatsService: {
    getInsightsSourceVersion: mock.sourceVersion,
    calculateGlobalCorrelations: mock.correlations,
} }));
vi.mock('@/i18n/server', () => ({
    getI18n: async () => ({ locale: mock.locale(), t: (key: string) => key }),
}));

import { GET } from './route';

const correlation = { text: 'Sertraline: doses taken moves with Headache', pValue: 0.001, n: 20 };
const hour = 60 * 60 * 1000;

beforeEach(() => {
    vi.clearAllMocks();
    mock.locale.mockReturnValue('pt-BR');
    mock.sourceVersion.mockResolvedValue('14:v3:abc');
    mock.correlations.mockResolvedValue([correlation]);
    mock.cacheFind.mockResolvedValue(null);
    mock.cacheUpsert.mockResolvedValue({});
});

describe('GET /api/insights cache version', () => {
    it('recomputes when only the language changed, and stores the tagged version', async () => {
        mock.cacheFind.mockResolvedValue({
            data: { correlations: [], sourceVersion: '14:v3:abc:en' },
            createdAt: new Date(Date.now() - 2 * hour),
            expiresAt: new Date(Date.now() - hour),
        });

        const body = await (await GET()).json();

        expect(mock.correlations).toHaveBeenCalledTimes(1);
        expect(body.cached).toBe(false);
        expect(mock.cacheUpsert).toHaveBeenCalledWith(expect.objectContaining({
            update: expect.objectContaining({
                data: { correlations: [correlation], sourceVersion: '14:v3:abc:pt-BR' },
            }),
        }));
    });

    it('serves the cache when the inputs and the language both match', async () => {
        mock.cacheFind.mockResolvedValue({
            data: { correlations: [correlation], sourceVersion: '14:v3:abc:pt-BR' },
            createdAt: new Date(Date.now() - 2 * hour),
            expiresAt: new Date(Date.now() - hour),
        });

        const body = await (await GET()).json();

        expect(mock.correlations).not.toHaveBeenCalled();
        expect(mock.cacheUpsert).not.toHaveBeenCalled();
        expect(body).toMatchObject({ cached: true, correlations: [correlation] });
    });

    it('answers empty without running the engine when the account has no data', async () => {
        mock.sourceVersion.mockResolvedValue('0:v3:empty');
        mock.cacheFind.mockResolvedValue({
            data: { correlations: [correlation], sourceVersion: '14:v3:abc:pt-BR' },
            createdAt: new Date(Date.now() - 2 * hour),
            expiresAt: new Date(Date.now() - hour),
        });

        const body = await (await GET()).json();

        expect(mock.correlations).not.toHaveBeenCalled();
        expect(mock.cacheUpsert).not.toHaveBeenCalled();
        expect(body.correlations).toEqual([]);
    });
});
