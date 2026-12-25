// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearEntitlementCache, isProUser, parseEntitlementActive } from './entitlement.server';

beforeEach(() => {
  clearEntitlementCache();
  vi.unstubAllEnvs();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('RevenueCat server entitlement', () => {
  it('accepts a future expiry and a lifetime null expiry, rejects missing or past', () => {
    const now = new Date('2026-12-24T12:00:00Z');
    const payload = (expires_date: string | null | undefined) => ({
      subscriber: { entitlements: { pro: expires_date === undefined ? {} : { expires_date } } },
    });
    expect(parseEntitlementActive(payload('2026-12-25T00:00:00Z'), 'pro', now)).toBe(true);
    expect(parseEntitlementActive(payload(null), 'pro', now)).toBe(true);
    expect(parseEntitlementActive(payload('2026-12-23T00:00:00Z'), 'pro', now)).toBe(false);
    expect(parseEntitlementActive(payload(undefined), 'pro', now)).toBe(false);
    expect(parseEntitlementActive({}, 'pro', now)).toBe(false);
    expect(parseEntitlementActive(payload('not-a-date'), 'pro', now)).toBe(false);
  });

  it('fails closed to free without a secret key and does not call fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('REVENUECAT_SECRET_API_KEY', '');
    await expect(isProUser('user-1')).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reads the subscriber with the secret key and caches briefly', async () => {
    vi.stubEnv('REVENUECAT_SECRET_API_KEY', 'sk_secret');
    const fetchMock = vi.fn(async () => Response.json({
      subscriber: { entitlements: { pro: { expires_date: '2099-01-01T00:00:00Z' } } },
    }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(isProUser('user-1')).resolves.toBe(true);
    await expect(isProUser('user-1')).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('https://api.revenuecat.com/v1/subscribers/user-1', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer sk_secret' }),
    }));
  });

  it('caches negative entitlement results briefly', async () => {
    vi.stubEnv('REVENUECAT_SECRET_API_KEY', 'sk_secret');
    const fetchMock = vi.fn(async () => Response.json({ subscriber: { entitlements: {} } }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(isProUser('user-free')).resolves.toBe(false);
    await expect(isProUser('user-free')).resolves.toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to the last positive entitlement on a transient error', async () => {
    vi.stubEnv('REVENUECAT_SECRET_API_KEY', 'sk_secret');
    let now = 1_000_000;
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => now);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ subscriber: { entitlements: { pro: { expires_date: null } } } }))
      .mockRejectedValueOnce(new Error('timeout'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(isProUser('user-paid')).resolves.toBe(true);
    now += 61_000;
    await expect(isProUser('user-paid')).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockResolvedValueOnce(Response.json({ subscriber: { entitlements: {} } }));
    now += 61_000;
    await expect(isProUser('user-paid')).resolves.toBe(false);
    nowSpy.mockRestore();
  });

  it('fails closed on HTTP or network errors', async () => {
    vi.stubEnv('REVENUECAT_SECRET_API_KEY', 'sk_secret');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })));
    await expect(isProUser('user-2')).resolves.toBe(false);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network'); }));
    await expect(isProUser('user-3')).resolves.toBe(false);
  });
});
