// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), importData: vi.fn() }));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/services/import.service', () => ({
    importUserData: mocks.importData,
    HealthConsentRequired: class HealthConsentRequired extends Error {},
}));
import { POST } from './route';

afterEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
});

describe('import error privacy', () => {
    it('does not expose sensitive exception details in logs or responses', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        mocks.auth.mockResolvedValue({ id: 'owner' });
        mocks.importData.mockRejectedValue(new Error('synthetic private medication'));
        const response = await POST(new Request('http://localhost/api/user/import', {
            method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
        }));
        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({ error: 'Import failed' });
        expect(log).toHaveBeenCalledWith('Import failed');
        expect(JSON.stringify(log.mock.calls)).not.toContain('synthetic private medication');
    });
});
