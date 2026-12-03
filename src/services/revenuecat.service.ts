const REVENUECAT_API = 'https://api.revenuecat.com/v1';

type RevenueCatSubscriber = {
    entitlements?: Record<string, { expires_date?: string | null }>;
};

export class RevenueCatUnavailableError extends Error {
    constructor() {
        super('Subscription status is temporarily unavailable');
        this.name = 'RevenueCatUnavailableError';
    }
}

/**
 * RevenueCat uses the Supabase user id as its stable app user id.
 * Missing configuration fails closed, so an unknown account never bypasses
 * the free tracker limit.
 */
export async function hasUnlimitedTrackers(userId: string): Promise<boolean> {
    const apiKey = process.env.REVENUECAT_SECRET_API_KEY;
    const entitlementId = process.env.REVENUECAT_ENTITLEMENT_ID;
    if (!apiKey || !entitlementId) return false;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
        const response = await fetch(`${REVENUECAT_API}/subscribers/${encodeURIComponent(userId)}`, {
            headers: {
                Accept: 'application/json',
                Authorization: `Bearer ${apiKey}`,
            },
            cache: 'no-store',
            signal: controller.signal,
        });

        if (!response.ok) throw new RevenueCatUnavailableError();
        const payload = await response.json() as RevenueCatSubscriber;
        const entitlement = payload.entitlements?.[entitlementId];
        if (!entitlement) return false;
        if (!entitlement.expires_date) return true;
        return new Date(entitlement.expires_date).getTime() > Date.now();
    } catch (error) {
        if (error instanceof RevenueCatUnavailableError) throw error;
        throw new RevenueCatUnavailableError();
    } finally {
        clearTimeout(timeout);
    }
}
