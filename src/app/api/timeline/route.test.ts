// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), doses: vi.fn(), labs: vi.fn(), entries: vi.fn() }));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/lib/prisma', () => ({ prisma: { medicationDose: { findMany: mocks.doses }, labResult: { findMany: mocks.labs }, habitEntry: { findMany: mocks.entries } } }));
import { GET } from './route';

const url = (query = '') => new Request(`http://localhost/api/timeline${query}`);
beforeEach(() => { vi.resetAllMocks(); mocks.auth.mockResolvedValue({ id: 'owner' }); mocks.doses.mockResolvedValue([]); mocks.labs.mockResolvedValue([]); mocks.entries.mockResolvedValue([]); });

describe('timeline', () => {
    it('merges owned doses, labs, and tracker entries in descending time order', async () => {
        mocks.doses.mockResolvedValue([{ id: 'd1', occurredAt: new Date('2026-12-03T12:00:00Z'), timeZone: 'UTC', status: 'taken', amount: 1, unit: 'tablet', medication: { substance: 'A', formulation: null } }]);
        mocks.labs.mockResolvedValue([{ id: 'l1', collectedAt: new Date('2026-12-03T13:00:00Z'), timeZone: 'UTC', name: 'TSH', value: '2', unit: 'mIU/L', source: 'RECORDED', provenance: null }]);
        mocks.entries.mockResolvedValue([{ id: 'e1', logicalDate: new Date('2026-12-02T00:00:00Z'), note: null, source: 'apple_health', habit: { name: 'Sleep' }, subvariableEntries: [{ id: 'v1', rawValue: null, numericValue: 8, source: 'apple_health', subvariable: { name: 'Hours', unit: 'h' } }] }]);
        const result = await GET(url('?from=2026-12-01T00:00:00Z&to=2026-12-04T00:00:00Z'));
        expect(result.status).toBe(200);
        const body = await result.json();
        expect(body.items.map((item: { id: string }) => item.id)).toEqual(['lab:l1', 'medication:d1', 'tracker:v1']);
        expect(body.items[2].source).toBe('imported');
    });
    it('scopes each query to owner and validates filters', async () => {
        expect((await GET(url('?kind=lab'))).status).toBe(200);
        expect(mocks.labs).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: 'owner' }) }));
        expect(mocks.doses).not.toHaveBeenCalled();
        expect((await GET(url('?kind=unknown'))).status).toBe(400);
        expect((await GET(url('?from=bad-date'))).status).toBe(400);
    });
    it('rejects unauthenticated access', async () => { mocks.auth.mockResolvedValue(null); expect((await GET(url())).status).toBe(401); });
});
