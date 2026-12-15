// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), medication: vi.fn(), doses: vi.fn() }));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/lib/prisma', () => ({ prisma: {
    medication: { findFirst: mocks.medication },
    medicationDose: { findMany: mocks.doses },
} }));
import { GET } from './route';

const request = (query = '?medicationId=m1') => new Request(`http://localhost/api/medications/doses${query}`);

beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ id: 'owner' });
    mocks.medication.mockResolvedValue({ id: 'm1', doseGeneration: 0 });
    mocks.doses.mockResolvedValue([{ id: 'd1', revisions: [{ revision: 1 }, { revision: 2 }] }]);
});

describe('dose history read', () => {
    it('requires authentication and a medication id', async () => {
        mocks.auth.mockResolvedValueOnce(null);
        expect((await GET(request())).status).toBe(401);
        expect((await GET(request(''))).status).toBe(400);
        expect(mocks.doses).not.toHaveBeenCalled();
    });
    it('returns no data for another owner’s medication', async () => {
        mocks.medication.mockResolvedValue(null);
        expect((await GET(request())).status).toBe(404);
        expect(mocks.medication).toHaveBeenCalledWith({ where: { id: 'm1', userId: 'owner' }, select: { id: true, doseGeneration: true } });
        expect(mocks.doses).not.toHaveBeenCalled();
    });
    it('returns owner-scoped dose revisions without caching', async () => {
        const result = await GET(request());
        expect(result.headers.get('cache-control')).toBe('no-store');
        expect(await result.json()).toEqual({ generation: 0, doses: [{ id: 'd1', revisions: [{ revision: 1 }, { revision: 2 }] }] });
        expect(mocks.doses).toHaveBeenCalledWith(expect.objectContaining({
            where: { medicationId: 'm1', userId: 'owner' },
            include: { revisions: { orderBy: { revision: 'asc' } } },
        }));
    });
    it('does not disclose database errors', async () => {
        mocks.doses.mockRejectedValue(new Error('sensitive data'));
        const result = await GET(request());
        expect(result.status).toBe(500);
        expect(await result.json()).toEqual({ error: 'unavailable' });
    });
});
