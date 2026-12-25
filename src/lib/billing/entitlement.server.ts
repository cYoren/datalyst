import 'server-only';
import { revenueCatEntitlementId } from './plans';

const POSITIVE_TTL_MS = 60_000;
const NEGATIVE_TTL_MS = 15_000;
const LAST_POSITIVE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map<string, { isPro: boolean; expiresAt: number }>();
const lastPositive = new Map<string, number>();

export function clearEntitlementCache(): void {
  cache.clear();
  lastPositive.clear();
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

function hasSubscriberPayload(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const subscriber = (payload as { subscriber?: unknown }).subscriber;
  if (!subscriber || typeof subscriber !== 'object') return false;
  const entitlements = (subscriber as { entitlements?: unknown }).entitlements;
  return Boolean(entitlements) && typeof entitlements === 'object';
}

function cacheState(userId: string, isPro: boolean): void {
  const ttl = isPro ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS;
  cache.set(userId, { isPro, expiresAt: Date.now() + ttl });
}

function fallbackPositive(userId: string): boolean {
  const seenAt = lastPositive.get(userId);
  if (seenAt === undefined) return false;
  if (Date.now() - seenAt > LAST_POSITIVE_TTL_MS) {
    lastPositive.delete(userId);
    return false;
  }
  return true;
}

/**
 * Server-side Pro check. Never trust client isPro. Both active and inactive
 * results are cached briefly; transient failures fall back to the last known
 * positive entitlement for 24 hours instead of downgrading a paying user.
 */
export async function isProUser(userId: string): Promise<boolean> {
  const apiKey = process.env.REVENUECAT_SECRET_API_KEY?.trim();
  if (!apiKey || !userId) return fallbackPositive(userId);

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
    if (!response.ok) {
      const fallback = fallbackPositive(userId);
      cacheState(userId, fallback);
      return fallback;
    }
    const payload = await response.json();
    if (!hasSubscriberPayload(payload)) {
      const fallback = fallbackPositive(userId);
      cacheState(userId, fallback);
      return fallback;
    }
    const active = parseEntitlementActive(payload, revenueCatEntitlementId());
    if (active) lastPositive.set(userId, Date.now());
    else lastPositive.delete(userId);
    cacheState(userId, active);
    return active;
  } catch {
    const fallback = fallbackPositive(userId);
    cacheState(userId, fallback);
    return fallback;
  }
}
