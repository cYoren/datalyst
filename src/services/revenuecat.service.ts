const REVENUECAT_API = 'https://api.revenuecat.com/v2';

type RevenueCatCustomer = {
    active_entitlements?: {
        items?: Array<{ entitlement_id?: string; expires_at?: number | null }>;
    };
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
    const projectId = process.env.REVENUECAT_PROJECT_ID;
    const entitlementId = process.env.REVENUECAT_ENTITLEMENT_ID;
    if (!apiKey || !projectId || !entitlementId) return false;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
        const response = await fetch(
            `${REVENUECAT_API}/projects/${encodeURIComponent(projectId)}/customers/${encodeURIComponent(userId)}`,
            {
                headers: {
                    Accept: 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                cache: 'no-store',
                signal: controller.signal,
            }
        );

        // A customer who has never used a paid product is a free account.
        if (response.status === 404) return false;
        if (!response.ok) throw new RevenueCatUnavailableError();
        const payload = await response.json() as RevenueCatCustomer;
        return (payload.active_entitlements?.items ?? []).some((entitlement) => {
            if (entitlement.entitlement_id !== entitlementId) return false;
            return !entitlement.expires_at || entitlement.expires_at > Date.now();
        });
    } catch (error) {
        if (error instanceof RevenueCatUnavailableError) throw error;
        throw new RevenueCatUnavailableError();
    } finally {
        clearTimeout(timeout);
    }
}
