// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    timelineShare: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
    medication: { findMany: vi.fn() },
    medicationDose: { findMany: vi.fn() },
    labResult: { findMany: vi.fn() },
    habitEntry: { findMany: vi.fn() },
    $queryRaw: vi.fn(),
}));
// The cap is enforced inside an interactive transaction; the test client is the same mocks.
const transaction = vi.fn(async (fn: (tx: typeof db) => unknown) => fn(db));
Object.assign(db, { $transaction: transaction });
const limiter = vi.hoisted(() => vi.fn());
vi.mock('@/lib/prisma', () => ({ prisma: db }));
vi.mock('@/lib/rate-limit', () => ({ checkSubjectRateLimit: limiter }));

import {
    allowPublicShareRead,
    createTimelineShare,
    listTimelineShares,
    readPublicTimelineShare,
    revokeOpenTimelineShares,
    revokeTimelineShare,
} from './timeline-share.service';
import { hashShareAddress, generateShareToken, hashShareToken } from '@/lib/timeline-share';

const NOW = new Date('2026-12-03T12:00:00.000Z');
const DAY = 86_400_000;

function shareRow(overrides: Record<string, unknown> = {}) {
    return {
        id: 'share-1',
        userId: 'owner-1',
        periodStart: new Date(NOW.getTime() - 30 * DAY),
        periodEnd: NOW,
        includeMedications: true,
        includeLabs: true,
        includeSymptoms: false,
        createdAt: NOW,
        expiresAt: new Date(NOW.getTime() + 30 * DAY),
        revokedAt: null,
        user: { name: 'Maria Aparecida', healthDataConsent: true },
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    db.timelineShare.findUnique.mockResolvedValue(shareRow());
    db.timelineShare.update.mockResolvedValue({});
    db.timelineShare.count.mockResolvedValue(0);
    db.timelineShare.updateMany.mockResolvedValue({ count: 0 });
    db.$queryRaw.mockResolvedValue([{ id: 'owner-1' }]);
    db.medication.findMany.mockResolvedValue([]);
    db.medicationDose.findMany.mockResolvedValue([]);
    db.labResult.findMany.mockResolvedValue([]);
    db.habitEntry.findMany.mockResolvedValue([]);
    limiter.mockResolvedValue({ allowed: true, limit: 60, remaining: 59, resetSeconds: 60 });
});

const token = generateShareToken().token;

describe('creating a link', () => {
    it('stores only the hash, with the chosen window and flags', async () => {
        db.timelineShare.create.mockResolvedValue({ id: 'share-1' });
        const result = await createTimelineShare('owner-1', {
            periodDays: 90, expiresInDays: 7, includeMedications: true, includeLabs: false, includeSymptoms: true,
        }, NOW);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        const issued = result.token;

        const data = db.timelineShare.create.mock.calls[0][0].data;
        expect(data.userId).toBe('owner-1');
        expect(data.tokenHash).toBe(hashShareToken(issued));
        expect(JSON.stringify(db.timelineShare.create.mock.calls[0][0])).not.toContain(issued);
        expect(data.periodStart.toISOString()).toBe(new Date(NOW.getTime() - 90 * DAY).toISOString());
        expect(data.periodEnd.toISOString()).toBe(NOW.toISOString());
        expect(data.expiresAt.toISOString()).toBe(new Date(NOW.getTime() + 7 * DAY).toISOString());
        expect(data).toMatchObject({ includeMedications: true, includeLabs: false, includeSymptoms: true });
        expect(result.share).toEqual({ id: 'share-1' });
    });

    it('holds the open-link cap in the same transaction as the insert, under a row lock', async () => {
        db.timelineShare.count.mockResolvedValue(9);
        db.timelineShare.create.mockResolvedValue({ id: 'share-10' });
        const input = { periodDays: 30, expiresInDays: 30, includeMedications: true, includeLabs: true, includeSymptoms: false } as const;

        expect((await createTimelineShare('owner-1', input, NOW)).ok).toBe(true);
        expect(transaction).toHaveBeenCalledTimes(1);
        // The person's row is locked before the count, so two requests cannot both read nine.
        expect(db.$queryRaw).toHaveBeenCalledTimes(1);
        expect(db.timelineShare.count.mock.calls[0][0]).toEqual({
            where: { userId: 'owner-1', revokedAt: null, expiresAt: { gt: NOW } },
        });

        db.timelineShare.count.mockResolvedValue(10);
        db.timelineShare.create.mockClear();
        expect(await createTimelineShare('owner-1', input, NOW)).toEqual({ ok: false, reason: 'too_many' });
        expect(db.timelineShare.create).not.toHaveBeenCalled();
    });
});

describe('listing and revoking', () => {
    it('lists only the owner’s links and never the token or its hash', async () => {
        db.timelineShare.findMany.mockResolvedValue([]);
        await listTimelineShares('owner-1');
        const query = db.timelineShare.findMany.mock.calls[0][0];
        expect(query.where).toEqual({ userId: 'owner-1' });
        expect(query.select.tokenHash).toBeUndefined();
        expect(Object.keys(query.select)).not.toContain('token');
    });

    it('revokes inside the owner scope and reports whether it did', async () => {
        db.timelineShare.updateMany.mockResolvedValue({ count: 1 });
        expect(await revokeTimelineShare('owner-1', 'share-1', NOW)).toBe(true);
        expect(db.timelineShare.updateMany.mock.calls[0][0].where).toEqual({ id: 'share-1', userId: 'owner-1', revokedAt: null });

        db.timelineShare.updateMany.mockResolvedValue({ count: 0 });
        expect(await revokeTimelineShare('owner-2', 'share-1', NOW)).toBe(false);
    });

    it('closes every open link on withdrawal, and giving consent again does not reopen one', async () => {
        db.timelineShare.updateMany.mockResolvedValue({ count: 2 });
        expect(await revokeOpenTimelineShares('owner-1', NOW)).toBe(2);
        // Only the links that are still open are touched; the row already revoked keeps its time.
        expect(db.timelineShare.updateMany.mock.calls[0][0]).toEqual({
            where: { userId: 'owner-1', revokedAt: null },
            data: { revokedAt: NOW },
        });

        // Consent is back on, but the row now carries a revocation time: it stays unreadable.
        db.timelineShare.findUnique.mockResolvedValue(shareRow({ revokedAt: NOW, user: { name: 'Maria', healthDataConsent: true } }));
        expect(await readPublicTimelineShare(token, NOW)).toBeNull();
        expect(db.medication.findMany).not.toHaveBeenCalled();
    });
});

describe('reading a shared timeline', () => {
    it('returns nothing for a value that cannot be a token, without a lookup', async () => {
        expect(await readPublicTimelineShare('nope', NOW)).toBeNull();
        expect(db.timelineShare.findUnique).not.toHaveBeenCalled();
    });

    it('looks the token up by hash', async () => {
        await readPublicTimelineShare(token, NOW);
        expect(db.timelineShare.findUnique.mock.calls[0][0].where).toEqual({ tokenHash: hashShareToken(token) });
    });

    it('treats unknown, revoked and expired identically and reads nothing', async () => {
        db.timelineShare.findUnique.mockResolvedValue(null);
        expect(await readPublicTimelineShare(token, NOW)).toBeNull();
        expect(db.labResult.findMany).not.toHaveBeenCalled();

        db.timelineShare.findUnique.mockResolvedValue(shareRow({ revokedAt: NOW }));
        expect(await readPublicTimelineShare(token, NOW)).toBeNull();
        expect(db.labResult.findMany).not.toHaveBeenCalled();

        db.timelineShare.findUnique.mockResolvedValue(shareRow({ expiresAt: new Date(NOW.getTime() - 1000) }));
        expect(await readPublicTimelineShare(token, NOW)).toBeNull();
        expect(db.labResult.findMany).not.toHaveBeenCalled();
    });

    it('stops serving every link once the owner withdraws health-data consent', async () => {
        db.timelineShare.findUnique.mockResolvedValue(shareRow({ user: { name: 'Maria', healthDataConsent: false } }));
        expect(await readPublicTimelineShare(token, NOW)).toBeNull();
        expect(db.medication.findMany).not.toHaveBeenCalled();
        expect(db.timelineShare.update).not.toHaveBeenCalled();
    });

    it('scopes every query by the share’s owner and its own period, never by the request', async () => {
        const view = await readPublicTimelineShare(token, NOW);
        const between = { gte: new Date(NOW.getTime() - 30 * DAY), lte: NOW };

        expect(db.medication.findMany.mock.calls[0][0].where).toEqual({ userId: 'owner-1', createdAt: { lte: NOW } });
        expect(db.medicationDose.findMany.mock.calls[0][0].where).toEqual({ userId: 'owner-1', occurredAt: between });
        expect(db.labResult.findMany.mock.calls[0][0].where).toEqual({ userId: 'owner-1', collectedAt: between });
        // Symptoms were not included, so their table was never read.
        expect(db.habitEntry.findMany).not.toHaveBeenCalled();
        expect(view?.ownerLabel).toBe('Maria');
        expect(JSON.stringify(view)).not.toContain('owner-1');
        expect(JSON.stringify(view)).not.toContain('maria@example.com');
    });

    it('reads only what the include flags allow', async () => {
        db.timelineShare.findUnique.mockResolvedValue(shareRow({ includeMedications: false, includeLabs: false, includeSymptoms: true }));
        db.habitEntry.findMany.mockResolvedValue([{
            logicalDate: new Date('2026-11-20T00:00:00.000Z'),
            habit: { name: 'Sleep' },
            subvariableEntries: [
                { rawValue: null, numericValue: 7, subvariable: { name: 'Hours', unit: 'h' } },
                { rawValue: 'good', numericValue: null, subvariable: { name: 'Quality', unit: null } },
            ],
        }]);

        const view = await readPublicTimelineShare(token, NOW);
        expect(db.medication.findMany).not.toHaveBeenCalled();
        expect(db.medicationDose.findMany).not.toHaveBeenCalled();
        expect(db.labResult.findMany).not.toHaveBeenCalled();
        expect(view?.medications).toEqual([]);
        expect(view?.doses).toEqual([]);
        expect(view?.labs).toEqual([]);
        expect(view?.symptoms).toEqual([
            { tracker: 'Sleep', variable: 'Hours', unit: 'h', points: [{ date: '2026-11-20', value: '7' }] },
            { tracker: 'Sleep', variable: 'Quality', unit: null, points: [{ date: '2026-11-20', value: 'good' }] },
        ]);
        // A period bound is still enforced on the one table that is read.
        expect(db.habitEntry.findMany.mock.calls[0][0].where.logicalDate).toEqual({
            gte: new Date(NOW.getTime() - 30 * DAY), lte: NOW,
        });
    });

    it('counts doses per medicine and keeps a stopped one only when it was taken in the period', async () => {
        db.medication.findMany.mockResolvedValue([
            { id: 'm1', substance: 'Levotiroxina', formulation: 'comprimido', strength: '50 mcg', dose: 1, doseUnit: 'comprimido', route: 'oral', schedule: 'manhã', archived: false },
            { id: 'm2', substance: 'Losartana', formulation: null, strength: null, dose: null, doseUnit: null, route: null, schedule: null, archived: false },
            { id: 'm3', substance: 'Paracetamol', formulation: null, strength: null, dose: null, doseUnit: null, route: null, schedule: null, archived: true },
        ]);
        db.medicationDose.findMany.mockResolvedValue([
            { occurredAt: NOW, timeZone: 'America/Sao_Paulo', amount: 1, unit: 'comprimido', status: 'taken', medication: { substance: 'Levotiroxina', formulation: 'comprimido' } },
            { occurredAt: NOW, timeZone: 'America/Sao_Paulo', amount: null, unit: null, status: 'skipped', medication: { substance: 'Losartana', formulation: null } },
            { occurredAt: NOW, timeZone: 'America/Sao_Paulo', amount: null, unit: null, status: 'missed', medication: { substance: 'Losartana', formulation: null } },
            { occurredAt: NOW, timeZone: 'America/Sao_Paulo', amount: 1, unit: 'comprimido', status: 'taken', medication: { substance: 'Levotiroxina', formulation: 'comprimido' } },
        ]);

        const view = await readPublicTimelineShare(token, NOW);
        expect(view?.medications.map((medication) => [medication.name, medication.taken, medication.skipped, medication.missed])).toEqual([
            ['Levotiroxina', 2, 0, 0],
            ['Losartana', 0, 1, 1],
        ]);
        expect(view?.medications[0].dose).toBe('1 comprimido');
        expect(view?.doses[0]).toMatchObject({ medication: 'Levotiroxina · comprimido', amount: '1 comprimido', status: 'taken', timeZone: 'America/Sao_Paulo' });
    });

    it('records the view without letting a failed counter break the page', async () => {
        await readPublicTimelineShare(token, NOW);
        expect(db.timelineShare.update.mock.calls[0][0]).toEqual({
            where: { id: 'share-1' },
            data: { lastViewedAt: NOW, viewCount: { increment: 1 } },
        });

        db.timelineShare.update.mockRejectedValue(new Error('counter unavailable'));
        await expect(readPublicTimelineShare(token, NOW)).resolves.not.toBeNull();
    });
});

describe('public read limit', () => {
    it('counts per client and fails closed when the limiter says no', async () => {
        expect(await allowPublicShareRead('203.0.113.7')).toBe(true);
        // The counter row holds a hash of the address, never the address itself.
        expect(limiter.mock.calls[0]).toEqual([`share-timeline:${hashShareAddress('203.0.113.7')}`, 60]);
        expect(limiter.mock.calls[0][0]).not.toContain('203.0.113.7');

        limiter.mockResolvedValue({ allowed: false, limit: 60, remaining: 0, resetSeconds: 20 });
        expect(await allowPublicShareRead('203.0.113.7')).toBe(false);
    });
});
