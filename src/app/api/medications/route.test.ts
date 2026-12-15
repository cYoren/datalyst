// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    auth: vi.fn(), profile: vi.fn(), lock: vi.fn(), list: vi.fn(), create: vi.fn(), find: vi.fn(), update: vi.fn(), remove: vi.fn(),
}));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/lib/prisma', () => ({ prisma: {
    user: { findUnique: mocks.profile },
    medication: { findMany: mocks.list, findFirst: mocks.find, create: mocks.create, updateMany: mocks.update, deleteMany: mocks.remove },
    $transaction: (fn: (tx: unknown) => unknown) => fn({ $queryRaw: mocks.lock, medication: { findFirst: mocks.find, create: mocks.create, updateMany: mocks.update, deleteMany: mocks.remove } }),
} }));
import { GET, PATCH, POST } from './route';

const record = { substance: 'Example', formulation: null, strength: '10 mg', dose: 1, doseUnit: 'tablet', route: 'oral', schedule: null };
const request = (method: string, body: unknown) => new Request('http://localhost/api/medications', {
    method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
});

beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ id: 'owner' });
    mocks.profile.mockResolvedValue({ healthDataConsent: true });
    mocks.lock.mockResolvedValue([{ healthDataConsent: true }]);
    mocks.list.mockResolvedValue([]);
    mocks.create.mockResolvedValue({ id: 'm1', ...record });
    mocks.find.mockResolvedValue({ supplyQuantity: 10 });
    mocks.update.mockResolvedValue({ count: 1 });
    mocks.remove.mockResolvedValue({ count: 1 });
});

describe('medication records', () => {
    it('rejects unauthenticated reads and writes', async () => {
        mocks.auth.mockResolvedValue(null);
        expect((await GET()).status).toBe(401);
        expect((await POST(request('POST', record))).status).toBe(401);
        expect(mocks.list).not.toHaveBeenCalled();
    });
    it('scopes listing and creation to the authenticated owner', async () => {
        const result = await GET();
        expect(result.headers.get('cache-control')).toBe('no-store');
        expect(await result.json()).toEqual({ ownerId: 'owner', consent: true, records: [] });
        expect(mocks.list).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'owner' } }));
        expect((await POST(request('POST', record))).status).toBe(201);
        expect(mocks.create).toHaveBeenCalledWith({ data: { ...record, userId: 'owner' } });
        expect((await POST(request('POST', { ...record, userId: 'other' }))).status).toBe(400);
    });
    it('rejects partial doses, negative numbers and missing consent', async () => {
        expect((await POST(request('POST', { ...record, doseUnit: null }))).status).toBe(400);
        expect((await POST(request('POST', { ...record, dose: -1 }))).status).toBe(400);
        mocks.lock.mockResolvedValue([{ healthDataConsent: false }]);
        expect((await POST(request('POST', record))).status).toBe(403);
        expect(mocks.create).not.toHaveBeenCalled();
    });
    it('scopes updates and deletion and does not reveal another owner’s record', async () => {
        mocks.update.mockResolvedValue({ count: 0 });
        expect((await PATCH(request('PATCH', { id: 'other', action: 'edit', record }))).status).toBe(404);
        expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'other', userId: 'owner' }, data: record });
        expect((await PATCH(request('PATCH', { id: 'm1', action: 'delete' }))).status).toBe(200);
        expect(mocks.remove).toHaveBeenCalledWith({ where: { id: 'm1', userId: 'owner' } });
    });
    it('allows archive and deletion after consent withdrawal, but not edit or restore', async () => {
        mocks.lock.mockResolvedValue([{ healthDataConsent: false }]);
        expect((await PATCH(request('PATCH', { id: 'm1', action: 'edit', record }))).status).toBe(403);
        expect((await PATCH(request('PATCH', { id: 'm1', action: 'restore' }))).status).toBe(403);
        expect((await PATCH(request('PATCH', { id: 'm1', action: 'archive' }))).status).toBe(200);
        expect((await PATCH(request('PATCH', { id: 'm1', action: 'delete' }))).status).toBe(200);
    });
    it('does not disclose sensitive input in database failure responses', async () => {
        mocks.create.mockRejectedValue(new Error('private details'));
        const result = await POST(request('POST', record));
        expect(result.status).toBe(500);
        expect(await result.json()).toEqual({ error: 'unavailable' });
    });
    it('requires consent and adds refill quantity without exposing another owner', async () => {
        expect((await PATCH(request('PATCH', { id: 'm1', action: 'refill', quantity: 5 }))).status).toBe(200);
        expect(mocks.find).toHaveBeenCalledWith({ where: { id: 'm1', userId: 'owner' }, select: { supplyQuantity: true } });
        expect(mocks.update).toHaveBeenCalledWith({ where: { id: 'm1', userId: 'owner' }, data: expect.objectContaining({ supplyQuantity: 15 }) });
        mocks.lock.mockResolvedValue([{ healthDataConsent: false }]);
        expect((await PATCH(request('PATCH', { id: 'm1', action: 'refill', quantity: 5 }))).status).toBe(403);
        mocks.lock.mockResolvedValue([{ healthDataConsent: true }]);
        mocks.find.mockResolvedValue(null);
        expect((await PATCH(request('PATCH', { id: 'other', action: 'refill', quantity: 5 }))).status).toBe(404);
    });
    it('rejects partial supply fields', async () => {
        expect((await POST(request('POST', { ...record, supplyQuantity: 10, supplyUnit: null }))).status).toBe(400);
        expect((await POST(request('POST', { ...record, supplyQuantity: null, supplyUnit: 'tablet' }))).status).toBe(400);
    });
});
