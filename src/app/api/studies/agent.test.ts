// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), agent: vi.fn(), scope: vi.fn(), limit: vi.fn(), dispatch: vi.fn() }));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/lib/agent-auth', () => ({ authenticateAccountAgent: mocks.agent, hasScope: mocks.scope }));
vi.mock('@/lib/rate-limit', () => ({ checkKeyRateLimit: mocks.limit }));
vi.mock('@cloud/research', () => ({ dispatchResearch: mocks.dispatch }));

import { GET, POST } from '@/app/api/studies/[[...path]]/route';

const context = (path: string[]) => ({ params: Promise.resolve({ path }) });
const agent = { apiKeyId: 'key-1', userId: 'agent-owner', scopes: ['research:write', 'research:read'], rateLimitPerMinute: 60, agentName: 'agent' };

describe('study lifecycle agent identity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue(null);
    mocks.agent.mockResolvedValue(agent);
    mocks.scope.mockImplementation((candidate: { scopes: string[] }, scope: string) => candidate.scopes.includes(scope));
    mocks.limit.mockResolvedValue({ allowed: true, limit: 60, remaining: 59, resetSeconds: 30 });
    mocks.dispatch.mockResolvedValue(Response.json({ ok: true }));
  });

  it('passes verified key identity and agent actor kind to the lifecycle', async () => {
    const response = await POST(new Request('https://datalyst.one/api/studies/study/lock', { method: 'POST', headers: { authorization: 'Bearer dl_test' } }), context(['study', 'lock']));
    expect(response.status).toBe(200);
    expect(mocks.dispatch).toHaveBeenCalledWith(expect.objectContaining({ action: 'lock', studyId: 'study', userId: 'agent-owner', actor: { kind: 'agent', apiKeyId: 'key-1' } }));
  });

  it('requires the read scope for lifecycle reads', async () => {
    mocks.agent.mockResolvedValue({ ...agent, scopes: ['research:write'] });
    const response = await GET(new Request('https://datalyst.one/api/studies/study/receipts', { headers: { authorization: 'Bearer dl_test' } }), context(['study', 'receipts']));
    expect(response.status).toBe(403);
    expect(mocks.dispatch).not.toHaveBeenCalled();
  });

  it('never lets an agent key act outside the lifecycle handlers', async () => {
    const response = await POST(new Request('https://datalyst.one/api/studies/join/code', { method: 'POST', headers: { authorization: 'Bearer dl_test' } }), context(['join', 'code']));
    expect(response.status).toBe(401);
    expect(mocks.agent).not.toHaveBeenCalled();
  });

  it('limits agent lifecycle requests by key', async () => {
    mocks.limit.mockResolvedValue({ allowed: false, limit: 60, remaining: 0, resetSeconds: 12 });
    const response = await POST(new Request('https://datalyst.one/api/studies/study/lock', { method: 'POST', headers: { authorization: 'Bearer dl_test' } }), context(['study', 'lock']));
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('12');
    expect(mocks.dispatch).not.toHaveBeenCalled();
  });
});
