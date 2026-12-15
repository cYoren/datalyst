import { describe, expect, it, vi } from 'vitest';

const tx = vi.hoisted(() => ({
    habit: { create: vi.fn() },
    habitEntry: { create: vi.fn() },
    $queryRaw: vi.fn(),
    medication: { create: vi.fn() },
    medicationDose: { create: vi.fn() },
    timelineShare: { create: vi.fn() },
}));
vi.mock('@/lib/prisma', () => ({ prisma: { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) } }));
import { HealthConsentRequired, importUserData } from './import.service';

describe('importUserData', () => {
    it('remaps tracker and field ids and skips orphan entries', async () => {
        tx.habit.create.mockResolvedValue({ id: 'new-h', subvariables: [{ id: 'new-s', name: 'Pain', order: 0 }] });
        tx.habitEntry.create.mockResolvedValue({});
        const result = await importUserData('me', {
            habits: [{ id: 'old-h', name: 'Headache', subvariables: [{ id: 'old-s', name: 'Pain', type: 'SCALE_0_10', order: 0 }] }],
            entries: [
                { habitId: 'old-h', logicalDate: '2026-10-01', subvariableEntries: [{ subvariableId: 'old-s', numericValue: 6 }] },
                { habitId: 'missing', logicalDate: '2026-10-02', subvariableEntries: [] },
            ],
        });
        expect(result).toEqual({ trackers: 1, entries: 1, medications: 0 });
        const data = tx.habitEntry.create.mock.calls[0][0].data;
        expect(data).toMatchObject({ userId: 'me', habitId: 'new-h' });
        expect(data.subvariableEntries.create).toEqual([{ subvariableId: 'new-s', numericValue: 6, rawValue: null }]);
    });
    it('rejects files that are not exports', async () => {
        await expect(importUserData('me', { hello: 'world' })).rejects.toThrow();
    });
    it('imports medication records into the current account only with consent', async () => {
        const medication = { id: 'old', userId: 'other', substance: 'Example', formulation: null, strength: null,
            dose: 1, doseUnit: 'tablet', route: null, schedule: null, archived: true };
        tx.$queryRaw.mockResolvedValue([{ healthDataConsent: true }]);
        tx.medication.create.mockResolvedValue({ id: 'new' });
        expect(await importUserData('me', { habits: [], entries: [], medications: [medication] })).toEqual({ trackers: 0, entries: 0, medications: 1 });
        expect(tx.medication.create).toHaveBeenCalledWith({ data: { substance: 'Example', formulation: null,
            strength: null, dose: 1, doseUnit: 'tablet', route: null, schedule: null, archived: true, userId: 'me' }, select: { id: true } });
        tx.$queryRaw.mockResolvedValue([{ healthDataConsent: false }]);
        await expect(importUserData('me', { habits: [], entries: [], medications: [medication] })).rejects.toBeInstanceOf(HealthConsentRequired);
    });
    it('remaps medication IDs and preserves dose revisions', async () => {
        const medication = { id: 'old', substance: 'Example', formulation: null, strength: null, dose: null, doseUnit: null, route: null, schedule: null, archived: false };
        const values = { status: 'taken', occurredAt: '2026-01-01T10:00:00Z', timeZone: 'America/New_York', amount: 1, unit: 'tablet' };
        const dose = { ...values, medicationId: 'old', revision: 1, createdAt: values.occurredAt, updatedAt: values.occurredAt, revisions: [{ ...values, revision: 1, createdAt: values.occurredAt }] };
        tx.$queryRaw.mockResolvedValue([{ healthDataConsent: true }]);
        tx.medication.create.mockResolvedValue({ id: 'new' });
        await importUserData('me', { habits: [], entries: [], medications: [medication], medicationDoses: [dose] });
        expect(tx.medicationDose.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: 'me', medicationId: 'new', revisions: { create: [expect.objectContaining({ revision: 1, amount: 1 })] } }) }));
        tx.medicationDose.create.mockClear();
        await importUserData('me', { habits: [], entries: [], medications: [medication], medicationDoses: [{ ...dose, supplyConsumed: 1 }] });
        expect(tx.medicationDose.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ supplyConsumed: 1 }) }));
        await expect(importUserData('me', { habits: [], entries: [], medications: [], medicationDoses: [dose] })).rejects.toThrow();
        await expect(importUserData('me', { habits: [], entries: [], medications: [medication], medicationDoses: [{ ...dose, amount: 2 }] })).rejects.toThrow();
    });
    it('imports a file that lists timeline links, without recreating a link', async () => {
        // The export carries a person's links, so an export must import. A link is a credential:
        // the row is not rebuilt from a file, which is why nothing here creates a share.
        const result = await importUserData('me', {
            habits: [], entries: [], medications: [],
            timelineShares: [{
                id: 'share-1', periodStart: '2026-11-03T12:00:00.000Z', periodEnd: '2026-12-03T12:00:00.000Z',
                includeMedications: true, includeLabs: true, includeSymptoms: false, createdAt: '2026-12-03T12:00:00.000Z',
                expiresAt: '2026-12-10T12:00:00.000Z', revokedAt: null, lastViewedAt: null, viewCount: 0,
            }],
        });
        expect(result).toEqual({ trackers: 0, entries: 0, medications: 0 });
        expect(tx.timelineShare.create).not.toHaveBeenCalled();
    });
});
