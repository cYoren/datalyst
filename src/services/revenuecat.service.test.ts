import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasUnlimitedTrackers } from './revenuecat.service';

const originalApiKey = process.env.REVENUECAT_SECRET_API_KEY;
const originalProjectId = process.env.REVENUECAT_PROJECT_ID;
const originalEntitlementId = process.env.REVENUECAT_ENTITLEMENT_ID;

afterEach(() => {
    vi.restoreAllMocks();
    if (originalApiKey === undefined) delete process.env.REVENUECAT_SECRET_API_KEY;
    else process.env.REVENUECAT_SECRET_API_KEY = originalApiKey;
    if (originalProjectId === undefined) delete process.env.REVENUECAT_PROJECT_ID;
    else process.env.REVENUECAT_PROJECT_ID = originalProjectId;
    if (originalEntitlementId === undefined) delete process.env.REVENUECAT_ENTITLEMENT_ID;
    else process.env.REVENUECAT_ENTITLEMENT_ID = originalEntitlementId;
});

describe('hasUnlimitedTrackers', () => {
    it('fails closed when RevenueCat is not configured', async () => {
        delete process.env.REVENUECAT_SECRET_API_KEY;
        delete process.env.REVENUECAT_PROJECT_ID;
        delete process.env.REVENUECAT_ENTITLEMENT_ID;

        await expect(hasUnlimitedTrackers('user-1')).resolves.toBe(false);
    });

    it('recognizes an active entitlement without exposing the API key', async () => {
        process.env.REVENUECAT_SECRET_API_KEY = 'secret-test-key';
        process.env.REVENUECAT_PROJECT_ID = 'proj-test';
        process.env.REVENUECAT_ENTITLEMENT_ID = 'unlimited';
        const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
            active_entitlements: { items: [{ entitlement_id: 'unlimited', expires_at: null }] },
        }), { status: 200 }));

        await expect(hasUnlimitedTrackers('user-1')).resolves.toBe(true);
        expect(fetchMock).toHaveBeenCalledWith(
            'https://api.revenuecat.com/v2/projects/proj-test/customers/user-1',
            expect.objectContaining({
                headers: expect.objectContaining({ Authorization: 'Bearer secret-test-key' }),
            }),
        );
    });

    it('does not treat an expired entitlement as active', async () => {
        process.env.REVENUECAT_SECRET_API_KEY = 'secret-test-key';
        process.env.REVENUECAT_PROJECT_ID = 'proj-test';
        process.env.REVENUECAT_ENTITLEMENT_ID = 'unlimited';
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
            active_entitlements: { items: [{ entitlement_id: 'unlimited', expires_at: 1577836800000 }] },
        }), { status: 200 }));

        await expect(hasUnlimitedTrackers('user-1')).resolves.toBe(false);
    });

    it('treats an unknown RevenueCat customer as a free account', async () => {
        process.env.REVENUECAT_SECRET_API_KEY = 'secret-test-key';
        process.env.REVENUECAT_PROJECT_ID = 'proj-test';
        process.env.REVENUECAT_ENTITLEMENT_ID = 'unlimited';
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 404 }));

        await expect(hasUnlimitedTrackers('user-1')).resolves.toBe(false);
    });
});
