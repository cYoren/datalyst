import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasUnlimitedTrackers } from './revenuecat.service';

const originalApiKey = process.env.REVENUECAT_SECRET_API_KEY;
const originalEntitlementId = process.env.REVENUECAT_ENTITLEMENT_ID;

afterEach(() => {
    vi.restoreAllMocks();
    if (originalApiKey === undefined) delete process.env.REVENUECAT_SECRET_API_KEY;
    else process.env.REVENUECAT_SECRET_API_KEY = originalApiKey;
    if (originalEntitlementId === undefined) delete process.env.REVENUECAT_ENTITLEMENT_ID;
    else process.env.REVENUECAT_ENTITLEMENT_ID = originalEntitlementId;
});

describe('hasUnlimitedTrackers', () => {
    it('fails closed when RevenueCat is not configured', async () => {
        delete process.env.REVENUECAT_SECRET_API_KEY;
        delete process.env.REVENUECAT_ENTITLEMENT_ID;

        await expect(hasUnlimitedTrackers('user-1')).resolves.toBe(false);
    });

    it('recognizes an active entitlement without exposing the API key', async () => {
        process.env.REVENUECAT_SECRET_API_KEY = 'secret-test-key';
        process.env.REVENUECAT_ENTITLEMENT_ID = 'unlimited';
        const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
            entitlements: { unlimited: { expires_date: null } },
        }), { status: 200 }));

        await expect(hasUnlimitedTrackers('user-1')).resolves.toBe(true);
        expect(fetchMock).toHaveBeenCalledWith(
            'https://api.revenuecat.com/v1/subscribers/user-1',
            expect.objectContaining({
                headers: expect.objectContaining({ Authorization: 'Bearer secret-test-key' }),
            }),
        );
    });

    it('does not treat an expired entitlement as active', async () => {
        process.env.REVENUECAT_SECRET_API_KEY = 'secret-test-key';
        process.env.REVENUECAT_ENTITLEMENT_ID = 'unlimited';
        vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
            entitlements: { unlimited: { expires_date: '2020-01-01T00:00:00Z' } },
        }), { status: 200 }));

        await expect(hasUnlimitedTrackers('user-1')).resolves.toBe(false);
    });
});
