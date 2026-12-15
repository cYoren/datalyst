// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    auth: vi.fn(), lock: vi.fn(), cancelled: vi.fn(), doseKey: vi.fn(), create: vi.fn(), doseFind: vi.fn(),
    doseUpdate: vi.fn(), revision: vi.fn(), medication: vi.fn(), supply: vi.fn(),
}));
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mocks.auth }));
vi.mock('@/lib/prisma', () => ({ prisma: {
    $transaction: (fn: (tx: unknown) => unknown) => fn({
        $queryRaw: mocks.lock,
        cancelledDoseRequest: { findUnique: mocks.cancelled },
        medicationDose: { findUnique: mocks.doseKey, findFirst: mocks.doseFind, create: mocks.create, updateMany: mocks.doseUpdate },
        medicationDoseRevision: { create: mocks.revision },
        medication: { findFirst: mocks.medication, updateMany: mocks.supply },
    }),
} }));
import { PATCH, POST } from './route';

const request = (method: string, body: unknown) => new Request('http://localhost/api/medications/doses', {
    method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
});
const taken = { status: 'taken', occurredAt: '2025-01-01T10:00:00Z', timeZone: 'UTC', amount: 2, unit: 'tablet' };
const skipped = { status: 'skipped', occurredAt: '2025-01-01T10:00:00Z', timeZone: 'UTC', amount: null, unit: null };
const medication = { id: 'm1', userId: 'owner', archived: false, doseGeneration: 0, dose: 1, doseUnit: 'tablet', supplyQuantity: 10, supplyUnit: 'tablet' };

beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ id: 'owner' });
    // One stub for every raw query: the consent/user lock and the medication row lock.
    mocks.lock.mockResolvedValue([{ id: 'owner', healthDataConsent: true, supplyQuantity: 10 }]);
    mocks.cancelled.mockResolvedValue(null);
    mocks.doseKey.mockResolvedValue(null);
    mocks.create.mockImplementation(({ data }: { data: Record<string, unknown> }) => Promise.resolve({ id: 'd1', revision: 1, revisions: [], ...data }));
    mocks.medication.mockResolvedValue(medication);
    mocks.supply.mockResolvedValue({ count: 1 });
    mocks.doseUpdate.mockResolvedValue({ count: 1 });
    mocks.doseFind.mockImplementation((args: { select?: Record<string, boolean>; include?: unknown }) => Promise.resolve(
        args.select?.medicationId ? { medicationId: 'm1', supplyConsumed: 2 } : { id: 'd1', revisions: [] },
    ));
});

const decrement = (n: number) => ({ where: { id: 'm1', userId: 'owner' }, data: { supplyQuantity: { decrement: n } } });
const increment = (n: number) => ({ where: { id: 'm1', userId: 'owner', supplyQuantity: { not: null } }, data: { supplyQuantity: { increment: n } } });
const storedConsumption = () => mocks.create.mock.calls[0][0].data.supplyConsumed;

describe('recording a dose moves supply in the same transaction', () => {
    it('decrements by the recorded amount in supply units and stores it on the dose', async () => {
        expect((await POST(request('POST', { medicationId: 'm1', requestId: crypto.randomUUID(), values: taken }))).status).toBe(201);
        expect(mocks.supply).toHaveBeenCalledWith(decrement(2));
        expect(storedConsumption()).toBe(2);
    });
    it('does not move supply for a skipped dose', async () => {
        expect((await POST(request('POST', { medicationId: 'm1', requestId: crypto.randomUUID(), values: skipped }))).status).toBe(201);
        expect(mocks.supply).not.toHaveBeenCalled();
        expect(storedConsumption()).toBe(0);
    });
    it('does not guess when the recorded unit is not the supply unit', async () => {
        const values = { ...taken, amount: 500, unit: 'mg' };
        expect((await POST(request('POST', { medicationId: 'm1', requestId: crypto.randomUUID(), values }))).status).toBe(201);
        expect(mocks.supply).not.toHaveBeenCalled();
    });
    it('leaves a medication without a configured supply untouched', async () => {
        mocks.medication.mockResolvedValue({ ...medication, supplyQuantity: null, supplyUnit: null });
        expect((await POST(request('POST', { medicationId: 'm1', requestId: crypto.randomUUID(), values: taken }))).status).toBe(201);
        expect(mocks.supply).not.toHaveBeenCalled();
    });
    it('never drives the count below zero and stores only what it took', async () => {
        expect((await POST(request('POST', { medicationId: 'm1', requestId: crypto.randomUUID(), values: { ...taken, amount: 20 } }))).status).toBe(201);
        expect(mocks.supply).toHaveBeenCalledWith(decrement(10));
        expect(storedConsumption()).toBe(10);
    });
    it('decrements once for a repeated request id', async () => {
        const body = { medicationId: 'm1', requestId: crypto.randomUUID(), values: taken };
        expect((await POST(request('POST', body))).status).toBe(201);
        mocks.doseKey.mockResolvedValue({ id: 'd1', medicationId: 'm1', revisions: [{ revision: 1, ...taken, occurredAt: new Date(taken.occurredAt) }] });
        expect((await POST(request('POST', body))).status).toBe(200);
        expect(mocks.supply).toHaveBeenCalledTimes(1);
        expect(mocks.create).toHaveBeenCalledTimes(1);
    });
});

describe('correcting a dose gives back what it took, then takes what the new record needs', () => {
    const correction = (values: unknown) => PATCH(request('PATCH', { id: 'd1', revision: 1, values }));
    const storedOnCorrection = () => mocks.doseUpdate.mock.calls.at(-1)?.[0].data.supplyConsumed;

    beforeEach(() => {
        mocks.medication.mockResolvedValue({ dose: 1, doseUnit: 'tablet', supplyQuantity: 10, supplyUnit: 'tablet' });
    });

    it('restores the stored amount when a taken dose becomes skipped', async () => {
        expect((await correction(skipped)).status).toBe(200);
        expect(mocks.supply).toHaveBeenCalledTimes(1);
        expect(mocks.supply).toHaveBeenCalledWith(increment(2));
        expect(storedOnCorrection()).toBe(0);
    });
    it('restores the stored amount, then takes the new one', async () => {
        expect((await correction({ ...taken, amount: 3 })).status).toBe(200);
        expect(mocks.supply).toHaveBeenNthCalledWith(1, increment(2));
        expect(mocks.supply).toHaveBeenNthCalledWith(2, decrement(3));
        expect(storedOnCorrection()).toBe(3);
    });
    it('restores what was stored even if the medication dose setting changed since', async () => {
        mocks.medication.mockResolvedValue({ dose: 2, doseUnit: 'tablet', supplyQuantity: 10, supplyUnit: 'tablet' });
        expect((await correction(skipped)).status).toBe(200);
        expect(mocks.supply).toHaveBeenCalledWith(increment(2));
    });
    it('a dose recorded before supply tracking leaves the count alone', async () => {
        mocks.doseFind.mockImplementation((args: { select?: Record<string, boolean> }) => Promise.resolve(
            args.select?.medicationId ? { medicationId: 'm1', supplyConsumed: null } : { id: 'd1', revisions: [] },
        ));
        expect((await correction(skipped)).status).toBe(200);
        expect(mocks.supply).not.toHaveBeenCalled();
    });
    it('leaves supply alone when the corrected revision loses the race', async () => {
        mocks.doseUpdate.mockResolvedValue({ count: 0 });
        expect((await correction(skipped)).status).toBe(409);
        expect(mocks.supply).not.toHaveBeenCalled();
    });
    it('restores the count when the correction cannot be converted into supply units', async () => {
        expect((await correction({ ...taken, amount: 500, unit: 'mg' })).status).toBe(200);
        expect(mocks.supply).toHaveBeenCalledTimes(1);
        expect(mocks.supply).toHaveBeenCalledWith(increment(2));
        expect(storedOnCorrection()).toBe(0);
    });
});
