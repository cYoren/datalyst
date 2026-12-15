// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    auth: vi.fn(),
    list: vi.fn(),
    create: vi.fn(),
    limit: vi.fn(),
    profile: vi.fn(),
}));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/lib/rate-limit', () => ({ checkSubjectRateLimit: mocks.limit }));
vi.mock('@/services/timeline-share.service', () => ({
    listTimelineShares: mocks.list,
    createTimelineShare: mocks.create,
}));
vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique: mocks.profile } } }));

import { GET, POST } from './route';
import { hashShareToken } from '@/lib/timeline-share';

const body = (value: unknown) => new Request('http://localhost/api/timeline/shares', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
});

beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ id: 'owner-1', email: 'owner@example.com' });
    mocks.list.mockResolvedValue([]);
    mocks.limit.mockResolvedValue({ allowed: true, limit: 10, remaining: 9, resetSeconds: 60 });
    mocks.profile.mockResolvedValue({ healthDataConsent: true });
    mocks.create.mockResolvedValue({
        ok: true,
        token: 'a'.repeat(43),
        share: { id: 'share-1', viewCount: 0 },
    });
});

describe('GET /api/timeline/shares', () => {
    it('requires a session', async () => {
        mocks.auth.mockResolvedValue(null);
        expect((await GET()).status).toBe(401);
        expect(mocks.list).not.toHaveBeenCalled();
    });

    it('lists only the signed-in person’s links', async () => {
        const response = await GET();
        expect(response.status).toBe(200);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        expect(mocks.list).toHaveBeenCalledWith('owner-1');
    });
});

describe('POST /api/timeline/shares', () => {
    it('requires a session', async () => {
        mocks.auth.mockResolvedValue(null);
        expect((await POST(body({ periodDays: 30 }))).status).toBe(401);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('rejects a body that names another user, an unknown period or nothing to show', async () => {
        expect((await POST(body({ periodDays: 30, userId: 'owner-2' }))).status).toBe(400);
        expect((await POST(body({ periodDays: 365 }))).status).toBe(400);
        expect((await POST(body({ periodDays: 30, includeMedications: false, includeLabs: false }))).status).toBe(400);
        expect((await POST(body(null))).status).toBe(400);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('refuses when health data consent was never given', async () => {
        mocks.profile.mockResolvedValue({ healthDataConsent: false });
        expect((await POST(body({ periodDays: 30 }))).status).toBe(403);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('refuses once the open-link limit is reached', async () => {
        mocks.create.mockResolvedValue({ ok: false, reason: 'too_many' });
        expect((await POST(body({ periodDays: 30 }))).status).toBe(409);
    });

    it('refuses a burst from one account', async () => {
        mocks.limit.mockResolvedValue({ allowed: false, limit: 10, remaining: 0, resetSeconds: 30 });
        const response = await POST(body({ periodDays: 30 }));
        expect(response.status).toBe(429);
        expect(mocks.limit).toHaveBeenCalledWith('timeline-share-create:owner-1', 10);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('creates the link for the session owner and returns the token once', async () => {
        const response = await POST(body({ periodDays: 90, expiresInDays: 7, includeSymptoms: true }));
        expect(response.status).toBe(201);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        const payload = await response.json();
        expect(payload.token).toHaveLength(43);
        // The owner of the row is the session, never anything in the request.
        expect(mocks.create).toHaveBeenCalledWith('owner-1', {
            periodDays: 90, expiresInDays: 7, includeMedications: true, includeLabs: true, includeSymptoms: true,
        });
        expect(JSON.stringify(payload)).not.toContain(hashShareToken(payload.token));
    });
});
