// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    cache: vi.fn(),
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    correlations: vi.fn(),
    streak: vi.fn(),
    totalDays: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
    prisma: {
        insightsCache: { findUnique: mocks.cache },
        shareCard: { create: mocks.create, findUnique: mocks.findUnique, update: mocks.update },
    },
}));
vi.mock('@/services/stats.service', () => ({
    StatsService: { calculateGlobalCorrelations: mocks.correlations },
}));
vi.mock('@/services/dashboard.service', () => ({
    DashboardService: { calculateUserStreak: mocks.streak, getTotalLoggingDays: mocks.totalDays },
}));

import { createShareCard, findPublicShareCard, readPublicShareCard } from './share-card.service';
import { hashShareToken } from '@/lib/timeline-share';

const TOKEN = 'c'.repeat(43);
const correlation = {
    variable1: { id: 'v1', name: 'Hours', habit: 'Sleep' },
    variable2: { id: 'v2', name: 'Score', habit: 'Energy' },
    pValue: 0.004,
    n: 21,
    coefficient: 0.62,
    text: 'Sleep (Hours) and Energy (Score) move together',
};

beforeEach(() => {
    vi.clearAllMocks();
    mocks.cache.mockResolvedValue({ data: { correlations: [correlation] } });
    mocks.correlations.mockResolvedValue([correlation]);
    mocks.create.mockResolvedValue({ id: 'card-1', kind: 'correlation', createdAt: new Date(), viewCount: 0 });
    mocks.update.mockResolvedValue({});
    mocks.streak.mockResolvedValue(27);
    mocks.totalDays.mockResolvedValue(142);
});

describe('creating a share card', () => {
    it('stores only a privacy-safe correlation summary by default', async () => {
        const result = await createShareCard('owner-1', { kind: 'correlation', includeNames: false });
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.token).toHaveLength(43);
        const data = mocks.create.mock.calls[0][0].data;
        expect(data.userId).toBe('owner-1');
        expect(data.kind).toBe('correlation');
        expect(data.tokenHash).toBe(hashShareToken(result.token));
        expect(data.payload).toEqual({ kind: 'correlation', n: 21, pValue: 0.004, coefficient: 0.62 });
        expect(JSON.stringify(data.payload)).not.toContain('Sleep');
        expect(JSON.stringify(data.payload)).not.toContain('move together');
    });

    it('adds tracker names only when the owner opts in', async () => {
        await createShareCard('owner-1', { kind: 'correlation', includeNames: true });
        expect(mocks.create.mock.calls[0][0].data.payload.names).toEqual(['Sleep', 'Energy']);
    });

    it('recomputes when the cache has no real correlation and refuses when there is none', async () => {
        mocks.cache.mockResolvedValue(null);
        await createShareCard('owner-1', { kind: 'correlation', includeNames: false });
        expect(mocks.correlations).toHaveBeenCalledWith('owner-1');

        mocks.correlations.mockResolvedValue([{ ...correlation, pValue: 0.5 }]);
        expect(await createShareCard('owner-1', { kind: 'correlation', includeNames: false })).toEqual({
            ok: false, reason: 'no_data',
        });
        expect(mocks.create).toHaveBeenCalledTimes(1);
    });

    it('builds a streak card from the session owner data', async () => {
        const result = await createShareCard('owner-1', { kind: 'streak', includeNames: false });
        expect(result.ok).toBe(true);
        expect(mocks.create.mock.calls[0][0].data.payload).toEqual({
            kind: 'streak', currentStreak: 27, totalDays: 142,
        });
    });

    it('refuses a streak card when the owner has no logged days', async () => {
        mocks.totalDays.mockResolvedValue(0);
        expect(await createShareCard('owner-1', { kind: 'streak', includeNames: false })).toEqual({
            ok: false, reason: 'no_data',
        });
        expect(mocks.create).not.toHaveBeenCalled();
    });
});

describe('reading a public share card', () => {
    const row = {
        id: 'card-1',
        payload: { kind: 'correlation', n: 21, pValue: 0.004 },
        createdAt: new Date('2026-12-25T00:00:00.000Z'),
        user: { healthDataConsent: true },
    };

    it('rejects a malformed token before touching the database', async () => {
        expect(await findPublicShareCard('short')).toBeNull();
        expect(mocks.findUnique).not.toHaveBeenCalled();
    });

    it('stops serving when health-data consent was withdrawn or the payload is invalid', async () => {
        mocks.findUnique.mockResolvedValue({ ...row, user: { healthDataConsent: false } });
        expect(await findPublicShareCard(TOKEN)).toBeNull();
        mocks.findUnique.mockResolvedValue({ ...row, payload: { kind: 'streak' } });
        expect(await findPublicShareCard(TOKEN)).toBeNull();
    });

    it('counts a page view only on the public read, never on metadata or OG reads', async () => {
        mocks.findUnique.mockResolvedValue(row);
        await findPublicShareCard(TOKEN);
        expect(mocks.update).not.toHaveBeenCalled();
        await readPublicShareCard(TOKEN, new Date('2026-12-25T12:00:00.000Z'));
        expect(mocks.update).toHaveBeenCalledWith({
            where: { id: 'card-1' },
            data: { lastViewedAt: new Date('2026-12-25T12:00:00.000Z'), viewCount: { increment: 1 } },
        });
        expect(mocks.findUnique.mock.calls[0][0].where.tokenHash).toBe(hashShareToken(TOKEN));
    });
});
