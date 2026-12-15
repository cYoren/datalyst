// @vitest-environment node
/**
 * A full entry (POST /api/entries, PATCH /api/entries/[id]) may only carry values for
 * variables that belong to its own tracker. A foreign `subvariableId` in the body used to
 * be written verbatim: the value landed in another account's series and the read returned
 * that variable's name, type and unit.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => {
    const tx = {
        habitEntry: { create: vi.fn(), update: vi.fn() },
        subvariableEntry: { createMany: vi.fn(), deleteMany: vi.fn() },
        userEvent: { create: vi.fn() },
    };
    return {
        tx,
        habit: { findUnique: vi.fn() },
        habitEntry: { findUnique: vi.fn() },
        subvariable: { findMany: vi.fn() },
        $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx)),
    };
});

vi.mock('@/lib/prisma', () => ({ prisma: mock }));

import { EntryService } from './entry.service';
import { ServiceError } from '@/lib/error-utils';

const createBody = (subvariableId: string) => ({
    habitId: 'tracker-a',
    logicalDate: '2026-11-23T00:00:00.000Z',
    note: undefined,
    timestamp: undefined,
    subvariableEntries: [{ subvariableId, numericValue: 99 }],
});

beforeEach(() => {
    vi.clearAllMocks();
    mock.habit.findUnique.mockResolvedValue({
        id: 'tracker-a',
        userId: 'user-1',
        subvariables: [{ id: 'var-a' }],
    });
    mock.subvariable.findMany.mockResolvedValue([{ id: 'var-a' }]);
    mock.tx.habitEntry.create.mockResolvedValue({ id: 'entry-1' });
    mock.tx.subvariableEntry.createMany.mockResolvedValue({ count: 1 });
    mock.tx.userEvent.create.mockResolvedValue({});
});

describe('EntryService.createEntry subvariable ownership', () => {
    it('rejects a variable that belongs to another tracker before anything is written', async () => {
        await expect(EntryService.createEntry('user-1', createBody('var-b')))
            .rejects.toMatchObject({ status: 400, message: 'subvariable_not_in_tracker' });
        expect(mock.$transaction).not.toHaveBeenCalled();
        expect(mock.tx.habitEntry.create).not.toHaveBeenCalled();
        expect(mock.tx.subvariableEntry.createMany).not.toHaveBeenCalled();
    });

    it('accepts a variable of the tracker it belongs to', async () => {
        await expect(EntryService.createEntry('user-1', createBody('var-a'))).resolves.toMatchObject({ id: 'entry-1' });
        expect(mock.tx.subvariableEntry.createMany).toHaveBeenCalledWith({
            data: [{ habitEntryId: 'entry-1', subvariableId: 'var-a', numericValue: 99, rawValue: undefined }],
        });
    });

    it('still refuses a tracker owned by somebody else', async () => {
        mock.habit.findUnique.mockResolvedValue({ id: 'tracker-a', userId: 'user-2', subvariables: [{ id: 'var-a' }] });
        await expect(EntryService.createEntry('user-1', createBody('var-a'))).rejects.toThrow('Habit not found or access denied');
        expect(mock.$transaction).not.toHaveBeenCalled();
    });

    it('reports the refusal as a ServiceError 400', async () => {
        const error = await EntryService.createEntry('user-1', createBody('var-b')).catch((thrown) => thrown);
        expect(error).toBeInstanceOf(ServiceError);
        expect(error.status).toBe(400);
    });
});

describe('EntryService.updateEntry subvariable ownership', () => {
    beforeEach(() => {
        mock.habitEntry.findUnique.mockResolvedValue({
            id: 'entry-1',
            userId: 'user-1',
            habitId: 'tracker-a',
            subvariableEntries: [],
        });
        mock.tx.habitEntry.update.mockResolvedValue({ id: 'entry-1' });
    });

    it('rejects a foreign variable before the transaction deletes the current values', async () => {
        await expect(EntryService.updateEntry('user-1', 'entry-1', { subvariableEntries: [{ subvariableId: 'var-b', numericValue: 1 }] }))
            .rejects.toMatchObject({ status: 400, message: 'subvariable_not_in_tracker' });
        expect(mock.$transaction).not.toHaveBeenCalled();
        expect(mock.tx.subvariableEntry.deleteMany).not.toHaveBeenCalled();
    });

    it('accepts its own variable', async () => {
        await EntryService.updateEntry('user-1', 'entry-1', { subvariableEntries: [{ subvariableId: 'var-a', numericValue: 1 }] });
        expect(mock.tx.subvariableEntry.deleteMany).toHaveBeenCalledWith({ where: { habitEntryId: 'entry-1' } });
        expect(mock.tx.subvariableEntry.createMany).toHaveBeenCalledWith({
            data: [{ habitEntryId: 'entry-1', subvariableId: 'var-a', numericValue: 1, rawValue: undefined }],
        });
    });

    it('still refuses an entry owned by somebody else', async () => {
        mock.habitEntry.findUnique.mockResolvedValue({ id: 'entry-1', userId: 'user-2', habitId: 'tracker-a', subvariableEntries: [] });
        await expect(EntryService.updateEntry('user-1', 'entry-1', { subvariableEntries: [{ subvariableId: 'var-a', numericValue: 1 }] }))
            .rejects.toThrow('Entry not found or access denied');
        expect(mock.$transaction).not.toHaveBeenCalled();
    });
});
