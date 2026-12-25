// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    auth: vi.fn(),
    create: vi.fn(),
    list: vi.fn(),
    limit: vi.fn(),
    profile: vi.fn(),
}));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/lib/rate-limit', () => ({ checkSubjectRateLimit: mocks.limit }));
vi.mock('@/services/share-card.service', () => ({
    createShareCard: mocks.create,
    listShareCards: mocks.list,
}));
vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique: mocks.profile } } }));

import { GET, POST } from './route';

const body = (value: unknown) => new Request('http://localhost/api/share/cards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
});

beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ id: 'owner-1', email: 'owner@example.com' });
    mocks.list.mockResolvedValue([]);
    mocks.limit.mockResolvedValue({ allowed: true, limit: 20, remaining: 19, resetSeconds: 60 });
    mocks.profile.mockResolvedValue({ healthDataConsent: true });
    mocks.create.mockResolvedValue({
        ok: true,
        token: 'a'.repeat(43),
        card: { id: 'card-1', kind: 'correlation', createdAt: new Date(), expiresAt: new Date(), revokedAt: null, lastViewedAt: null, viewCount: 0 },
    });
});

describe('GET /api/share/cards', () => {
    it('requires a session', async () => {
        mocks.auth.mockResolvedValue(null);
        expect((await GET()).status).toBe(401);
        expect(mocks.list).not.toHaveBeenCalled();
    });

    it('lists only the signed-in owner cards', async () => {
        const response = await GET();
        expect(response.status).toBe(200);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        expect(mocks.list).toHaveBeenCalledWith('owner-1');
    });
});

describe('POST /api/share/cards', () => {
    it('requires a session', async () => {
        mocks.auth.mockResolvedValue(null);
        expect((await POST(body({ kind: 'streak' }))).status).toBe(401);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('rejects unknown fields, an unknown kind, an unknown expiry and a missing body', async () => {
        expect((await POST(body({ kind: 'streak', userId: 'owner-2' }))).status).toBe(400);
        expect((await POST(body({ kind: 'other' }))).status).toBe(400);
        expect((await POST(body({ kind: 'streak', expiresInDays: 365 }))).status).toBe(400);
        expect((await POST(body(null))).status).toBe(400);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('refuses when health-data consent was never given', async () => {
        mocks.profile.mockResolvedValue({ healthDataConsent: false });
        expect((await POST(body({ kind: 'correlation' }))).status).toBe(403);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('refuses a burst from one account', async () => {
        mocks.limit.mockResolvedValue({ allowed: false, limit: 20, remaining: 0, resetSeconds: 30 });
        const response = await POST(body({ kind: 'streak' }));
        expect(response.status).toBe(429);
        expect(mocks.limit).toHaveBeenCalledWith('share-card-create:owner-1', 20);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('answers 409 when there is nothing to share or the open-card cap is reached', async () => {
        mocks.create.mockResolvedValue({ ok: false, reason: 'no_data' });
        const noData = await POST(body({ kind: 'correlation' }));
        expect(noData.status).toBe(409);
        expect(await noData.json()).toEqual({ error: 'no_data' });

        mocks.create.mockResolvedValue({ ok: false, reason: 'too_many' });
        const capped = await POST(body({ kind: 'correlation' }));
        expect(capped.status).toBe(409);
        expect(await capped.json()).toEqual({ error: 'too_many' });
    });

    it('creates the card for the session owner and defaults names off and expiry to 30 days', async () => {
        const response = await POST(body({ kind: 'correlation' }));
        expect(response.status).toBe(201);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        const payload = await response.json();
        expect(payload.token).toHaveLength(43);
        expect(mocks.create).toHaveBeenCalledWith('owner-1', {
            kind: 'correlation', includeNames: false, expiresInDays: 30,
        });
    });

    it('passes an explicit opt-in for tracker names and expiry', async () => {
        await POST(body({ kind: 'correlation', includeNames: true, expiresInDays: 7 }));
        expect(mocks.create).toHaveBeenCalledWith('owner-1', {
            kind: 'correlation', includeNames: true, expiresInDays: 7,
        });
    });
});
