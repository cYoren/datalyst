import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  prisma: { user: { findUnique: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
    subvariable: { findMany: vi.fn() }, subvariableEntry: { findMany: vi.fn() },
    insightsCache: { findUnique: vi.fn(), upsert: vi.fn() }, aiDailyUsage: { upsert: vi.fn(), updateMany: vi.fn() }, $transaction: vi.fn() },
  correlations: vi.fn(), explain: vi.fn(), rateLimit: vi.fn(), isProUser: vi.fn(),
}));
vi.mock('@/lib/billing/entitlement.server', () => ({ isProUser: mocks.isProUser }));
vi.mock('@/lib/prisma', () => ({ prisma: mocks.prisma }));
vi.mock('./stats.service', () => ({ StatsService: { calculateGlobalCorrelations: mocks.correlations } }));
vi.mock('@/ai/insights', async importOriginal => ({ ...await importOriginal<typeof import('@/ai/insights')>(), explainEvidence: mocks.explain }));
// The limiter keeps process-wide buckets; its own behaviour is covered in
// src/ai/__tests__/rate-limit.test.ts, so here it is a switch we can flip.
vi.mock('@/ai/rate-limit', () => ({ checkAiRateLimit: mocks.rateLimit, AI_RUNS_PER_MINUTE: 6 }));
import { configuredDailyLimitUsd, generateAiInsights } from './ai-insights.service';
import { buildEvidence, evidenceHash } from '@/ai/insights';

const consentAt = new Date('2026-10-07T00:00:00Z');
const row = { variable1: { id: 'a', habit: 'private', name: 'private' }, variable2: { id: 'b', habit: 'private', name: 'private' }, coefficient: 0.6, pValue: 0.001, n: 20, method: 'pearson' };
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('DEEPSEEK_API_KEY', 'synthetic');
  vi.stubEnv('DEEPSEEK_MODEL_ID', 'deepseek-flash');
  vi.stubEnv('AI_DAILY_LIMIT_USD', '0.10');
  mocks.prisma.user.findUnique.mockResolvedValue({ aiConsent: true, aiConsentAt: consentAt });
  mocks.prisma.user.findFirst.mockResolvedValue({ id: 'owner' });
  mocks.prisma.user.updateMany.mockResolvedValue({ count: 1 });
  mocks.prisma.subvariable.findMany.mockResolvedValue([{ id: 'a', habitId: 'habit-a' }, { id: 'b', habitId: 'habit-b' }]);
  mocks.prisma.subvariableEntry.findMany.mockResolvedValue([]);
  mocks.prisma.aiDailyUsage.updateMany.mockResolvedValue({ count: 1 });
  mocks.prisma.$transaction.mockImplementation(fn => fn(mocks.prisma));
  mocks.correlations.mockResolvedValue([row]);
  mocks.explain.mockResolvedValue({ version: 1, findings: [] });
  mocks.rateLimit.mockReturnValue({ allowed: true, limit: 6, remaining: 5, resetSeconds: 60 });
  mocks.isProUser.mockResolvedValue(false);
});

describe('AI insight consent, ownership and durable budget', () => {
  it('refuses collection and invocation without consent', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ aiConsent: false });
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'consent_required' });
    expect(mocks.correlations).not.toHaveBeenCalled();
    expect(mocks.explain).not.toHaveBeenCalled();
  });
  it('degrades without keys before querying measurements', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', '');
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'unavailable' });
    expect(mocks.correlations).not.toHaveBeenCalled();
  });
  it('scopes evidence, history, cache and reservation to the authenticated owner', async () => {
    await generateAiInsights('owner');
    expect(mocks.correlations).toHaveBeenCalledWith('owner');
    expect(mocks.prisma.subvariableEntry.findMany.mock.calls[0][0].where).toMatchObject({ habitEntry: { userId: 'owner' }, subvariable: { habit: { userId: 'owner' } } });
    expect(mocks.prisma.insightsCache.upsert.mock.calls[0][0].where).toEqual({ userId: 'owner' });
    expect(mocks.prisma.aiDailyUsage.updateMany.mock.calls[0][0]).toMatchObject({ where: { userId: 'owner' }, data: { reservedUsd: { increment: expect.any(Number) } } });
  });
  it('invokes no provider when the atomic reservation fails', async () => {
    mocks.prisma.aiDailyUsage.updateMany.mockResolvedValue({ count: 0 });
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'budget_exceeded', status: 429 });
    expect(mocks.explain).not.toHaveBeenCalled();
  });
  it('fails closed for invalid budget configuration', async () => {
    vi.stubEnv('AI_DAILY_LIMIT_USD', 'invalid');
    mocks.prisma.aiDailyUsage.updateMany.mockImplementation(({ where }) => ({ count: where.reservedUsd.lte < 0 ? 0 : 1 }));
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'budget_exceeded' });
    expect(mocks.explain).not.toHaveBeenCalled();
  });
  it('checks revocation again before invocation', async () => {
    mocks.prisma.user.updateMany.mockResolvedValue({ count: 0 });
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'consent_required' });
    expect(mocks.explain).not.toHaveBeenCalled();
  });
  it('locks consent before dispatch, inside the same transaction as publication', async () => {
    const order: string[] = [];
    mocks.prisma.user.updateMany.mockImplementation(async () => { order.push('lock'); return { count: 1 }; });
    mocks.explain.mockImplementation(async () => { order.push('dispatch'); return { findings: [], nextExperiment: null, limitations: '' }; });
    mocks.prisma.insightsCache.upsert.mockImplementation(async () => { order.push('publish'); });
    mocks.prisma.$transaction.mockImplementation(async fn => { order.push('begin'); const r = await fn(mocks.prisma); order.push('commit'); return r; });
    await generateAiInsights('owner');
    expect(order).toEqual(['begin', 'lock', 'lock', 'dispatch', 'publish', 'commit']);
  });
  it('does not publish a result after consent was withdrawn in flight', async () => {
    mocks.prisma.user.updateMany.mockResolvedValue({ count: 0 });
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'consent_required' });
    expect(mocks.prisma.insightsCache.upsert).not.toHaveBeenCalled();
  });
  it('checks revocation on a cache hit without charging for cached results', async () => {
    const facts = buildEvidence([{ ...row, variable1: { ...row.variable1, habitId: 'habit-a' }, variable2: { ...row.variable2, habitId: 'habit-b' } }]);
    mocks.prisma.insightsCache.findUnique.mockResolvedValue({ aiEvidenceHash: evidenceHash(facts, {}, 'deepseek-flash'), aiExpiresAt: new Date(Date.now() + 60000), aiData: { version: 4, synthetic: true } });
    mocks.prisma.user.findFirst.mockResolvedValue(null);
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'consent_required' });
    expect(mocks.prisma.aiDailyUsage.updateMany).not.toHaveBeenCalled();
    expect(mocks.explain).not.toHaveBeenCalled();
  });
  it('does not serve a cached payload from an older result version', async () => {
    const facts = buildEvidence([{ ...row, variable1: { ...row.variable1, habitId: 'habit-a' }, variable2: { ...row.variable2, habitId: 'habit-b' } }]);
    mocks.prisma.insightsCache.findUnique.mockResolvedValue({ aiEvidenceHash: evidenceHash(facts, {}, 'deepseek-flash'), aiExpiresAt: new Date(Date.now() + 60000), aiData: { version: 2, nextExperiment: { independentId: 'a' } } });
    const result = await generateAiInsights('owner');
    expect(result.cached).toBe(false);
    expect(mocks.explain).toHaveBeenCalled();
  });

  it('refuses to spend a provider call once the per-minute limit is spent', async () => {
    // The coarse request bucket is still open; the provider-call bucket is not.
    mocks.rateLimit.mockImplementation((_user: string, capability: string) =>
      capability === 'insights'
        ? { allowed: false, limit: 6, remaining: 0, resetSeconds: 42 }
        : { allowed: true, limit: 12, remaining: 11, resetSeconds: 60 });
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'rate_limited', status: 429 });
    expect(mocks.rateLimit).toHaveBeenCalledWith('owner', 'insights');
    expect(mocks.explain).not.toHaveBeenCalled();
    // The budget hold is taken first, so an over-budget user does not also burn minute quota;
    // the cost of that order is one unused hold, which is the conservative side.
    expect(mocks.prisma.aiDailyUsage.updateMany).toHaveBeenCalledTimes(1);
  });

  it('stops a hot loop before the correlation query, not after it', async () => {
    mocks.rateLimit.mockReturnValue({ allowed: false, limit: 12, remaining: 0, resetSeconds: 30 });
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'rate_limited' });
    expect(mocks.correlations).not.toHaveBeenCalled();
    expect(mocks.prisma.subvariableEntry.findMany).not.toHaveBeenCalled();
  });

  it('serves a cached payload without charging the provider call', async () => {
    const facts = buildEvidence([{ ...row, variable1: { ...row.variable1, habitId: 'habit-a' }, variable2: { ...row.variable2, habitId: 'habit-b' } }]);
    mocks.prisma.insightsCache.findUnique.mockResolvedValue({ aiEvidenceHash: evidenceHash(facts, {}, 'deepseek-flash'), aiExpiresAt: new Date(Date.now() + 60000), aiData: { version: 4, synthetic: true } });
    await generateAiInsights('owner');
    // The coarse request bucket is charged before the expensive queries; the provider-call
    // bucket is not, so a cached answer costs nothing.
    expect(mocks.rateLimit).toHaveBeenCalledWith('owner', 'insights:request', 12);
    expect(mocks.rateLimit).not.toHaveBeenCalledWith('owner', 'insights');
  });

  it('gives free users one explanation per 7 days', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({
      aiConsent: true,
      aiConsentAt: consentAt,
      aiLastExplanationAt: new Date(Date.now() - 2 * 86_400_000),
    });
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'budget_exceeded', status: 429 });
    expect(mocks.explain).not.toHaveBeenCalled();

    mocks.prisma.user.findUnique.mockResolvedValue({
      aiConsent: true,
      aiConsentAt: consentAt,
      aiLastExplanationAt: new Date(Date.now() - 8 * 86_400_000),
    });
    await generateAiInsights('owner');
    expect(mocks.explain).toHaveBeenCalled();
  });

  it('serves a cached answer even when the free weekly slot is already used', async () => {
    const facts = buildEvidence([{ ...row, variable1: { ...row.variable1, habitId: 'habit-a' }, variable2: { ...row.variable2, habitId: 'habit-b' } }]);
    mocks.prisma.user.findUnique.mockResolvedValue({
      aiConsent: true,
      aiConsentAt: consentAt,
      aiLastExplanationAt: new Date(),
    });
    mocks.prisma.insightsCache.findUnique.mockResolvedValue({
      aiEvidenceHash: evidenceHash(facts, {}, 'deepseek-flash'),
      aiExpiresAt: new Date(Date.now() + 60000),
      aiData: { version: 4, synthetic: true },
    });
    const result = await generateAiInsights('owner');
    expect(result).toMatchObject({ state: 'ready', cached: true });
    expect(mocks.prisma.aiDailyUsage.updateMany).not.toHaveBeenCalled();
    expect(mocks.explain).not.toHaveBeenCalled();
  });

  it('lets Pro skip the free weekly quota without touching the free timestamp', async () => {
    mocks.isProUser.mockResolvedValue(true);
    mocks.prisma.user.findUnique.mockResolvedValue({
      aiConsent: true,
      aiConsentAt: consentAt,
      aiLastExplanationAt: new Date(),
    });
    await generateAiInsights('owner');
    expect(mocks.prisma.user.updateMany.mock.calls.some(([arg]) => {
      const data = (arg as { data?: Record<string, unknown> }).data;
      return data?.aiLastExplanationAt instanceof Date;
    })).toBe(false);
    expect(mocks.explain).toHaveBeenCalled();
  });

  it('claims the free weekly slot atomically before dispatch', async () => {
    mocks.isProUser.mockResolvedValue(false);
    mocks.prisma.user.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    await expect(generateAiInsights('owner')).rejects.toMatchObject({ state: 'budget_exceeded', status: 429 });
    expect(mocks.prisma.user.updateMany.mock.calls[1][0].where).toMatchObject({
      id: 'owner',
      OR: [
        { aiLastExplanationAt: null },
        { aiLastExplanationAt: { lte: expect.any(Date) } },
      ],
    });
    expect(mocks.explain).not.toHaveBeenCalled();
  });

  it('keeps separate free and Pro daily budget fallbacks', () => {
    expect(configuredDailyLimitUsd(undefined, 0.10)).toBe(0.10);
    expect(configuredDailyLimitUsd(undefined, 0.50)).toBe(0.50);
    expect(configuredDailyLimitUsd('', 0.50)).toBe(0.50);
    expect(configuredDailyLimitUsd('invalid', 0.50)).toBe(0);
    expect(configuredDailyLimitUsd('2', 0.50)).toBe(1);
  });
});
