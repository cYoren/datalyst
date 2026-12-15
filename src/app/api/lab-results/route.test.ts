// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), lock: vi.fn(), list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/lib/prisma', () => ({ prisma: {
    labResult: { findMany: mocks.list },
    $transaction: (fn: (tx: unknown) => unknown) => fn({ $queryRaw: mocks.lock, labResult: { create: mocks.create, updateMany: mocks.update, deleteMany: mocks.remove } }),
} }));
import { GET, PATCH, POST } from './route';

const record = { name: 'TSH', value: '2.1', unit: 'mIU/L', referenceRange: '0.4–4.0', collectedAt: '2026-12-03T12:00:00.000Z', timeZone: 'America/Sao_Paulo', source: 'RECORDED', provenance: null, notes: null };
const request = (method: string, body: unknown) => new Request('http://localhost/api/lab-results', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ id: 'owner' });
    mocks.lock.mockResolvedValue([{ healthDataConsent: true }]);
    mocks.list.mockResolvedValue([]);
    mocks.create.mockResolvedValue({ id: 'r1', ...record });
    mocks.update.mockResolvedValue({ count: 1 });
    mocks.remove.mockResolvedValue({ count: 1 });
});

describe('lab results', () => {
    it('scopes reads and writes to authenticated owner', async () => {
        expect((await GET()).status).toBe(200);
        expect(mocks.list).toHaveBeenCalledWith({ where: { userId: 'owner' }, orderBy: { collectedAt: 'desc' } });
        expect((await POST(request('POST', record))).status).toBe(201);
        expect(mocks.create).toHaveBeenCalledWith({ data: expect.objectContaining({ userId: 'owner', name: 'TSH' }) });
        expect((await PATCH(request('PATCH', { action: 'edit', id: 'r1', record }))).status).toBe(200);
        expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'r1', userId: 'owner' }, data: expect.objectContaining({ name: 'TSH' }) });
        expect((await PATCH(request('PATCH', { action: 'delete', id: 'r1' }))).status).toBe(200);
    });
    it('requires consent and rejects modeled or invalid input', async () => {
        mocks.lock.mockResolvedValue([{ healthDataConsent: false }]);
        expect((await POST(request('POST', record))).status).toBe(403);
        mocks.lock.mockResolvedValue([{ healthDataConsent: true }]);
        expect((await POST(request('POST', { ...record, source: 'MODELED' }))).status).toBe(400);
        expect((await POST(request('POST', { ...record, timeZone: 'not/a-zone' }))).status).toBe(400);
    });
    it('does not disclose sensitive database errors', async () => {
        mocks.create.mockRejectedValue(new Error('private result details'));
        const response = await POST(request('POST', record));
        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({ error: 'unavailable' });
    });
});
