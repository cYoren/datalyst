// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    appSessionLog: { deleteMany: vi.fn() },
    userEvent: { deleteMany: vi.fn() },
    insightsCache: { deleteMany: vi.fn() },
    apiKeyUsage: { deleteMany: vi.fn() },
    apiKeyEvent: { deleteMany: vi.fn() },
    connectCode: { deleteMany: vi.fn() },
    timelineShare: { deleteMany: vi.fn() },
    shareCard: { deleteMany: vi.fn() },
}));
vi.mock('@/lib/prisma', () => ({ prisma: db }));

import { SHARE_ROW_DAYS, purgeRetention } from './retention';

beforeEach(() => {
    vi.clearAllMocks();
    for (const model of Object.values(db)) model.deleteMany.mockResolvedValue({ count: 0 });
});

const DAY = 24 * 60 * 60 * 1000;

describe('purgeRetention', () => {
    it('deletes a link row 30 days after it stopped being readable', async () => {
        db.timelineShare.deleteMany.mockResolvedValue({ count: 3 });
        const result = await purgeRetention();

        expect(SHARE_ROW_DAYS).toBe(30);
        const where = db.timelineShare.deleteMany.mock.calls[0][0].where;
        expect(where.OR).toHaveLength(2);
        // Both ways a link dies are walked: it expired, or it was revoked.
        const cutoff = where.OR[0].expiresAt.lt as Date;
        expect(cutoff.getTime()).toBe(where.OR[1].revokedAt.lt.getTime());
        const expected = Date.now() - 30 * DAY;
        expect(Math.abs(cutoff.getTime() - expected)).toBeLessThan(60_000);
        // A link that is still open is never touched.
        expect(db.timelineShare.deleteMany.mock.calls[0][0].where).not.toHaveProperty('expiresAt');
        expect(result.deleted.timelineShares).toBe(3);
        expect(result.cutoffs.timelineShares).toBe(cutoff.toISOString());
    });

    it('deletes an expired or revoked share card row 30 days after it stopped being readable', async () => {
        db.shareCard.deleteMany.mockResolvedValue({ count: 2 });
        const result = await purgeRetention();

        const where = db.shareCard.deleteMany.mock.calls[0][0].where;
        expect(where.OR).toHaveLength(2);
        const cutoff = where.OR[0].expiresAt.lt as Date;
        expect(cutoff.getTime()).toBe(where.OR[1].revokedAt.lt.getTime());
        const expected = Date.now() - 30 * DAY;
        expect(Math.abs(cutoff.getTime() - expected)).toBeLessThan(60_000);
        expect(where).not.toHaveProperty('expiresAt');
        expect(result.deleted.shareCards).toBe(2);
        expect(result.cutoffs.shareCards).toBe(cutoff.toISOString());
    });
});
