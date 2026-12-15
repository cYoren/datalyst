import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getUser, getUserProfile } = vi.hoisted(() => ({ getUser: vi.fn(), getUserProfile: vi.fn() }));
vi.mock('@/lib/auth-utils', () => ({ getUser, getUserProfile }));
import { getSavedTheme } from './theme-preference';

describe('account theme preference', () => {
    beforeEach(() => { getUser.mockReset(); getUserProfile.mockReset(); });
    it.each(['LIGHT', 'DARK'] as const)('reads %s only for the authenticated account', async theme => {
        getUser.mockResolvedValue({ id: 'synthetic-account' });
        getUserProfile.mockResolvedValue({ theme });
        expect(await getSavedTheme()).toBe(theme);
        expect(getUserProfile).toHaveBeenCalledWith('synthetic-account');
    });
    it('uses system for anonymous visitors without querying a profile', async () => {
        getUser.mockResolvedValue(null);
        expect(await getSavedTheme()).toBeUndefined();
        expect(getUserProfile).not.toHaveBeenCalled();
    });
    it('uses system for a SYSTEM preference', async () => {
        getUser.mockResolvedValue({ id: 'synthetic-account' });
        getUserProfile.mockResolvedValue({ theme: 'SYSTEM' });
        expect(await getSavedTheme()).toBeUndefined();
    });
});
