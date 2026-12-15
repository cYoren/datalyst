// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), revoke: vi.fn() }));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/services/timeline-share.service', () => ({ revokeTimelineShare: mocks.revoke }));

import { DELETE } from './route';

const call = (id = 'share-1') => DELETE(
    new Request(`http://localhost/api/timeline/shares/${id}`, { method: 'DELETE' }),
    { params: Promise.resolve({ id }) },
);

beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ id: 'owner-1' });
    mocks.revoke.mockResolvedValue(true);
});

describe('DELETE /api/timeline/shares/:id', () => {
    it('requires a session', async () => {
        mocks.auth.mockResolvedValue(null);
        expect((await call()).status).toBe(401);
        expect(mocks.revoke).not.toHaveBeenCalled();
    });

    it('revokes inside the owner scope, so another person’s link is a 404', async () => {
        mocks.revoke.mockResolvedValue(false);
        expect((await call()).status).toBe(404);
        expect(mocks.revoke).toHaveBeenCalledWith('owner-1', 'share-1');
    });

    it('revokes the owner’s link', async () => {
        const response = await call();
        expect(response.status).toBe(200);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        expect(await response.json()).toEqual({ success: true });
    });
});
