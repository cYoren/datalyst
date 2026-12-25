// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => {
    const mocks = {
        cache: vi.fn(),
        create: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        count: vi.fn(),
        queryRaw: vi.fn(),
        correlations: vi.fn(),
        streak: vi.fn(),
        totalDays: vi.fn(),
        limit: vi.fn(),
    };
    const db: Record<string, unknown> = {
        insightsCache: { findUnique: mocks.cache },
        shareCard: {
            create: mocks.create,
            findUnique: mocks.findUnique,
            findMany: mocks.findMany,
            update: mocks.update,
            updateMany: mocks.updateMany,
            count: mocks.count,
        },
        $queryRaw: mocks.queryRaw,
        $transaction: vi.fn(async (fn: (tx: Record<string, unknown>) => unknown) => fn(db)),
    };
    return { mocks, db };
});
const { mocks } = state;
const db = state.db as {
    $transaction: ReturnType<typeof vi.fn>;
    $queryRaw: ReturnType<typeof vi.fn>;
};

vi.mock('@/lib/prisma', () => ({ prisma: state.db }));
vi.mock('@/lib/rate-limit', () => ({ checkSubjectRateLimit: state.mocks.limit }));
vi.mock('@/services/stats.service', () => ({
    StatsService: { calculateGlobalCorrelations: state.mocks.correlations },
}));
vi.mock('@/services/dashboard.service', () => ({
    DashboardService: { calculateUserStreak: state.mocks.streak, getTotalLoggingDays: state.mocks.totalDays },
}));

import {
    allowPublicShareCardRead,
    createShareCard,
    findPublicShareCard,
    listShareCards,
    readPublicShareCard,
    revokeOpenShareCards,
    revokeShareCard,
} from './share-card.service';
import { hashShareToken, hashShareAddress } from '@/lib/timeline-share';

const TOKEN = 'c'.repeat(43);
const NOW = new Date('2026-12-25T12:00:00.000Z');
const DAY = 86_400_000;
const correlation = {
    variable1: { id: 'v1', name: 'Hours', habit: 'Sleep' },
    variable2: { id: 'v2', name: 'Score', habit: 'Energy' },
    pValue: 0.004,
    n: 21,
    coefficient: 0.62,
    text: 'Sleep (Hours) and Energy (Score) move together',
};

const summary = {
    id: 'card-1', kind: 'correlation', createdAt: NOW, expiresAt: new Date(NOW.getTime() + 30 * DAY),
    revokedAt: null, lastViewedAt: null, viewCount: 0,
};

beforeEach(() => {
    vi.clearAllMocks();
    mocks.cache.mockResolvedValue({ data: { correlations: [correlation] } });
    mocks.correlations.mockResolvedValue([correlation]);
    mocks.create.mockResolvedValue(summary);
    mocks.count.mockResolvedValue(0);
    mocks.queryRaw.mockResolvedValue([{ id: 'owner-1' }]);
    mocks.update.mockResolvedValue({});
    mocks.updateMany.mockResolvedValue({ count: 0 });
    mocks.streak.mockResolvedValue(27);
    mocks.totalDays.mockResolvedValue(142);
    mocks.limit.mockResolvedValue({ allowed: true, limit: 60, remaining: 59, resetSeconds: 60 });
});

describe('creating a share card', () => {
    it('stores only a privacy-safe correlation summary, its hash and a 30-day expiry by default', async () => {
        const result = await createShareCard('owner-1', { kind: 'correlation', includeNames: false, expiresInDays: 30 }, NOW);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.token).toHaveLength(43);
        const data = mocks.create.mock.calls[0][0].data;
        expect(data.userId).toBe('owner-1');
        expect(data.kind).toBe('correlation');
        expect(data.tokenHash).toBe(hashShareToken(result.token));
        expect(data.expiresAt.toISOString()).toBe(new Date(NOW.getTime() + 30 * DAY).toISOString());
        expect(data.payload).toEqual({ kind: 'correlation', n: 21, pValue: 0.004, coefficient: 0.62 });
        expect(JSON.stringify(data.payload)).not.toContain('Sleep');
        expect(JSON.stringify(data.payload)).not.toContain('move together');
    });

    it('adds tracker names only when the owner opts in and respects the chosen expiry', async () => {
        await createShareCard('owner-1', { kind: 'correlation', includeNames: true, expiresInDays: 7 }, NOW);
        const data = mocks.create.mock.calls[0][0].data;
        expect(data.payload.names).toEqual(['Sleep', 'Energy']);
        expect(data.expiresAt.toISOString()).toBe(new Date(NOW.getTime() + 7 * DAY).toISOString());
    });

    it('holds the open-card cap in the same transaction as the insert, under a row lock', async () => {
        await createShareCard('owner-1', { kind: 'correlation', includeNames: false, expiresInDays: 30 }, NOW);
        expect(db.$transaction).toHaveBeenCalledTimes(1);
        expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
        expect(mocks.count.mock.calls[0][0]).toEqual({
            where: { userId: 'owner-1', revokedAt: null, expiresAt: { gt: NOW } },
        });

        mocks.count.mockResolvedValue(10);
        mocks.create.mockClear();
        expect(await createShareCard('owner-1', { kind: 'correlation', includeNames: false, expiresInDays: 30 }, NOW))
            .toEqual({ ok: false, reason: 'too_many' });
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('recomputes when the cache has no real correlation and refuses when there is none', async () => {
        mocks.cache.mockResolvedValue(null);
        await createShareCard('owner-1', { kind: 'correlation', includeNames: false, expiresInDays: 30 }, NOW);
        expect(mocks.correlations).toHaveBeenCalledWith('owner-1');

        mocks.correlations.mockResolvedValue([{ ...correlation, pValue: 0.5 }]);
        expect(await createShareCard('owner-1', { kind: 'correlation', includeNames: false, expiresInDays: 30 }, NOW))
            .toEqual({ ok: false, reason: 'no_data' });
        expect(mocks.create).toHaveBeenCalledTimes(1);
    });

    it('builds a streak card from the session owner data', async () => {
        const result = await createShareCard('owner-1', { kind: 'streak', includeNames: false, expiresInDays: 30 }, NOW);
        expect(result.ok).toBe(true);
        expect(mocks.create.mock.calls[0][0].data.payload).toEqual({
            kind: 'streak', currentStreak: 27, totalDays: 142,
        });
    });

    it('refuses a streak card when the streak is zero or there are no logged days', async () => {
        mocks.streak.mockResolvedValue(0);
        expect(await createShareCard('owner-1', { kind: 'streak', includeNames: false, expiresInDays: 30 }, NOW))
            .toEqual({ ok: false, reason: 'no_data' });
        mocks.streak.mockResolvedValue(27);
        mocks.totalDays.mockResolvedValue(0);
        expect(await createShareCard('owner-1', { kind: 'streak', includeNames: false, expiresInDays: 30 }, NOW))
            .toEqual({ ok: false, reason: 'no_data' });
        expect(mocks.create).not.toHaveBeenCalled();
    });
});

describe('listing and revoking', () => {
    it('lists only the owner cards and never the token or its hash', async () => {
        mocks.findMany.mockResolvedValue([]);
        await listShareCards('owner-1');
        const query = mocks.findMany.mock.calls[0][0];
        expect(query.where).toEqual({ userId: 'owner-1' });
        expect(query.select.tokenHash).toBeUndefined();
        expect(Object.keys(query.select)).not.toContain('token');
        expect(query.select.expiresAt).toBe(true);
        expect(query.select.revokedAt).toBe(true);
    });

    it('revokes inside the owner scope and reports whether it did', async () => {
        mocks.updateMany.mockResolvedValue({ count: 1 });
        expect(await revokeShareCard('owner-1', 'card-1', NOW)).toBe(true);
        expect(mocks.updateMany.mock.calls[0][0].where).toEqual({ id: 'card-1', userId: 'owner-1', revokedAt: null });
        expect(mocks.updateMany.mock.calls[0][0].data).toEqual({ revokedAt: NOW });

        mocks.updateMany.mockResolvedValue({ count: 0 });
        expect(await revokeShareCard('owner-1', 'card-2', NOW)).toBe(false);
    });

    it('revokes every open card when consent is withdrawn', async () => {
        mocks.updateMany.mockResolvedValue({ count: 2 });
        expect(await revokeOpenShareCards('owner-1', NOW)).toBe(2);
        expect(mocks.updateMany.mock.calls[0][0].where).toEqual({ userId: 'owner-1', revokedAt: null });
    });
});

describe('reading a public share card', () => {
    const row = {
        id: 'card-1',
        payload: { kind: 'correlation', n: 21, pValue: 0.004 },
        createdAt: NOW,
        expiresAt: new Date(NOW.getTime() + 30 * DAY),
        revokedAt: null,
        user: { healthDataConsent: true },
    };

    it('rejects a malformed token before touching the database', async () => {
        expect(await findPublicShareCard('short', NOW)).toBeNull();
        expect(mocks.findUnique).not.toHaveBeenCalled();
    });

    it('stops serving when consent was withdrawn, the card expired, was revoked or payload is invalid', async () => {
        mocks.findUnique.mockResolvedValue({ ...row, user: { healthDataConsent: false } });
        expect(await findPublicShareCard(TOKEN, NOW)).toBeNull();

        mocks.findUnique.mockResolvedValue({ ...row, expiresAt: new Date(NOW.getTime() - 1) });
        expect(await findPublicShareCard(TOKEN, NOW)).toBeNull();

        mocks.findUnique.mockResolvedValue({ ...row, revokedAt: new Date(NOW.getTime() - 1) });
        expect(await findPublicShareCard(TOKEN, NOW)).toBeNull();

        mocks.findUnique.mockResolvedValue({ ...row, payload: { kind: 'streak' } });
        expect(await findPublicShareCard(TOKEN, NOW)).toBeNull();
    });

    it('counts a page view only on the public read, never on metadata or OG reads', async () => {
        mocks.findUnique.mockResolvedValue(row);
        await findPublicShareCard(TOKEN, NOW);
        expect(mocks.update).not.toHaveBeenCalled();
        await readPublicShareCard(TOKEN, NOW);
        expect(mocks.update).toHaveBeenCalledWith({
            where: { id: 'card-1' },
            data: { lastViewedAt: NOW, viewCount: { increment: 1 } },
        });
        expect(mocks.findUnique.mock.calls[0][0].where.tokenHash).toBe(hashShareToken(TOKEN));
    });

    it('rate limits public reads per hashed address', async () => {
        expect(await allowPublicShareCardRead('203.0.113.7')).toBe(true);
        expect(mocks.limit).toHaveBeenCalledWith(`share-card:${hashShareAddress('203.0.113.7')}`, 60);

        mocks.limit.mockResolvedValue({ allowed: false, limit: 60, remaining: 0, resetSeconds: 30 });
        expect(await allowPublicShareCardRead('203.0.113.7')).toBe(false);
    });
});
