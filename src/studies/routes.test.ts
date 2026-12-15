// @vitest-environment node
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const HAS_CLOUD_RESEARCH = existsSync(join(process.cwd(), 'src/cloud/research/index.ts'));
// Private tree: the Cloud handler is present but unconfigured in tests (503).
// Public snapshot: the export-ignored handler is replaced by the self-host stub (501).
const RESEARCH_UNAVAILABLE = HAS_CLOUD_RESEARCH ? 503 : 501;
const mocks = vi.hoisted(() => ({ auth: vi.fn(), evidence: vi.fn(), create: vi.fn(), join: vi.fn(), withdraw: vi.fn() }));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/studies/service', () => ({ listStudies: vi.fn(), createStudy: mocks.create, inviteInfo: vi.fn(), joinStudy: mocks.join, studyEvidence: mocks.evidence, participantView: vi.fn(), withdraw: mocks.withdraw, changeStudy: vi.fn(), addStudyMember: vi.fn() }));
import { GET, POST } from '@/app/api/studies/[[...path]]/route';
const context = (path: string[]) => ({ params: Promise.resolve({ path }) });
describe('study API boundary', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.auth.mockResolvedValue({ id: 'actor' }); });
  it.each([
    ...['publish-status', 'receipts', 'reviewer-export', 'registries', 'report'].map(resource => ['GET', resource]),
    ...['lock', 'approve', 'approve-mainnet', 'enrolment-open', 'enrolment-close', 'collection-close', 'deviations', 'report', 'stop', 'registries'].map(resource => ['POST', resource]),
  ])('guards the %s %s v2 cloud handler', async (method, resource) => {
    const request = () => new Request(`http://localhost/api/studies/study/${resource}`, { method });
    const handler = method === 'GET' ? GET : POST;
    expect((await handler(request(), context(['study', resource]))).status).toBe(RESEARCH_UNAVAILABLE);
    mocks.auth.mockResolvedValue(null);
    expect((await handler(request(), context(['study', resource]))).status).toBe(401);
    mocks.auth.mockResolvedValue({ id: 'actor' });
    if (method === 'POST') {
      expect((await handler(new Request(`http://localhost/api/studies/study/${resource}`, { method, headers: { origin: 'https://attacker.invalid' } }), context(['study', resource]))).status).toBe(403);
    }
  });
  it.each(['pause', 'resume'])('requires an operator session for POST %s', async (resource) => {
    mocks.auth.mockResolvedValue(null);
    expect((await POST(new Request(`http://localhost/api/studies/study/${resource}`, { method: 'POST' }), context(['study', resource]))).status).toBe(401);
    mocks.auth.mockResolvedValue({ id: 'actor' });
    expect((await POST(new Request(`http://localhost/api/studies/study/${resource}`, { method: 'POST', headers: { origin: 'https://attacker.invalid' } }), context(['study', resource]))).status).toBe(403);
  });
  it('requires an authenticated identity before data or schema access', async () => {
    mocks.auth.mockResolvedValue(null);
    const response = await GET(new Request('http://localhost/api/studies/study/export'), context(['study', 'export']));
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(mocks.evidence).not.toHaveBeenCalled();
  });
  it('never accepts a submitted actor identity', async () => {
    const response = await POST(new Request('http://localhost/api/studies/study/withdraw', { method: 'POST', body: JSON.stringify({ userId: 'victim' }) }), context(['study', 'withdraw']));
    expect(response.status).toBe(400);
    expect(mocks.withdraw).not.toHaveBeenCalled();
  });
  it('rejects cross-origin consent changes', async () => {
    const response = await POST(new Request('http://localhost/api/studies/join/code', { method: 'POST', headers: { origin: 'https://attacker.invalid' }, body: '{}' }), context(['join', 'code']));
    expect(response.status).toBe(403);
    expect(mocks.join).not.toHaveBeenCalled();
  });
  it('forwards a strict v2 join payload and rejects a partial one', async () => {
    mocks.join.mockResolvedValue({ id: 'study', experimentId: 'experiment', enrolmentIndex: 0 });
    const body = { protocolHash: 'a'.repeat(64), accepted: true, lockCommitment: 'b'.repeat(64), consentVersion: '1', locale: 'en', consentHash: 'c'.repeat(64), eligibilityAnswers: [true] };
    const accepted = await POST(new Request('http://localhost/api/studies/join/code', { method: 'POST', body: JSON.stringify(body) }), context(['join', 'code']));
    expect(accepted.status).toBe(201);
    expect(mocks.join).toHaveBeenCalledWith('actor', 'code', body, true);
    const partial = await POST(new Request('http://localhost/api/studies/join/code', { method: 'POST', body: JSON.stringify({ protocolHash: 'a'.repeat(64), accepted: true, lockCommitment: 'b'.repeat(64) }) }), context(['join', 'code']));
    expect(partial.status).toBe(400);
  });
  it('requires literal explicit consent and bounds protocol payload size', async () => {
    const response = await POST(new Request('http://localhost/api/studies/join/code', { method: 'POST', body: JSON.stringify({ accepted: false, protocolHash: 'a'.repeat(64) }) }), context(['join', 'code']));
    expect(response.status).toBe(400);
    const oversized = await POST(new Request('http://localhost/api/studies', { method: 'POST', body: ' '.repeat(25000) }), context([]));
    expect(oversized.status).toBe(413);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('omits invitation codes and researcher role from downloadable evidence', async () => {
    mocks.evidence.mockResolvedValue({ joinCode: 'private-invite', role: 'OWNER', rows: [{ participant: 'P-abc', day: 1, condition: 'B', value: 3 }], codebook: { value: 'points' } });
    const response = await GET(new Request('http://localhost/api/studies/study/export'), context(['study', 'export']));
    const body = await response.json();
    expect(body.joinCode).toBeUndefined();
    expect(body.role).toBeUndefined();
    expect(body.codebook).toEqual({ value: 'points' });
    expect(mocks.evidence).toHaveBeenCalledWith('actor', 'study');
    expect(response.headers.get('content-disposition')).toContain('attachment');
  });
  it('exports the reviewed AI protocol schema without access to participant data', async () => {
    const response = await GET(new Request('http://localhost/api/studies/schema'), context(['schema']));
    const schema = await response.json();
    expect(schema.properties.schemaVersion.const).toBe('datalyst.study.v1');
    expect(schema.additionalProperties).toBe(false);
    expect(mocks.evidence).not.toHaveBeenCalled();
  });
});
