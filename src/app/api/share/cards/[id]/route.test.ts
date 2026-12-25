// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), revoke: vi.fn() }));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/services/share-card.service', () => ({ revokeShareCard: mocks.revoke }));

import { DELETE } from './route';

const call = (id = 'card-1') => DELETE(
    new Request(`http://localhost/api/share/cards/${id}`, { method: 'DELETE' }),
    { params: Promise.resolve({ id }) },
);

beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ id: 'owner-1' });
    mocks.revoke.mockResolvedValue(true);
});

describe('DELETE /api/share/cards/:id', () => {
    it('requires a session', async () => {
        mocks.auth.mockResolvedValue(null);
        expect((await call()).status).toBe(401);
        expect(mocks.revoke).not.toHaveBeenCalled();
    });

    it('revokes inside the owner scope, so another person card is a 404', async () => {
        mocks.revoke.mockResolvedValue(false);
        expect((await call()).status).toBe(404);
        expect(mocks.revoke).toHaveBeenCalledWith('owner-1', 'card-1');
    });

    it('revokes the owner card', async () => {
        const response = await call();
        expect(response.status).toBe(200);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        expect(await response.json()).toEqual({ success: true });
    });
});
