import 'server-only';
import { revenueCatEntitlementId } from './plans';

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { isPro: boolean; expiresAt: number }>();

export function clearEntitlementCache(): void {
  cache.clear();
}

/**
 * RevenueCat subscriber payloads mark an entitlement active either by a future
 * expires_date or by a null expires_date for lifetime purchases.
 */
export function parseEntitlementActive(payload: unknown, entitlementId: string, now = new Date()): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const subscriber = (payload as { subscriber?: unknown }).subscriber;
  if (!subscriber || typeof subscriber !== 'object') return false;
  const entitlements = (subscriber as { entitlements?: unknown }).entitlements;
  if (!entitlements || typeof entitlements !== 'object') return false;
  const entitlement = (entitlements as Record<string, unknown>)[entitlementId];
  if (!entitlement || typeof entitlement !== 'object') return false;
  if (!('expires_date' in entitlement)) return false;
  const expiresDate = (entitlement as { expires_date?: unknown }).expires_date;
  if (expiresDate === null) return true;
  if (typeof expiresDate !== 'string') return false;
  const expires = new Date(expiresDate);
  if (Number.isNaN(expires.getTime())) return false;
  return expires.getTime() > now.getTime();
}

/**
 * Server-side Pro check. Never trust client isPro. Fails closed to free when
 * the secret key is missing, the request fails, or the payload is unreadable.
 */
export async function isProUser(userId: string): Promise<boolean> {
  const apiKey = process.env.REVENUECAT_SECRET_API_KEY?.trim();
  if (!apiKey || !userId) return false;

  const cached = cache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.isPro;

  try {
    const response = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    if (!response.ok) return false;
    const payload = await response.json();
    const active = parseEntitlementActive(payload, revenueCatEntitlementId());
    // Cache only positive entitlements so a purchase is visible on the very next request.
    if (active) cache.set(userId, { isPro: true, expiresAt: Date.now() + CACHE_TTL_MS });
    else cache.delete(userId);
    return active;
  } catch {
    return false;
  }
}
