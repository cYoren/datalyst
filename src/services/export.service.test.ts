import { beforeEach, describe, expect, it, vi } from 'vitest';

const prisma = vi.hoisted(() => Object.fromEntries(
    ['user', 'habit', 'habitEntry', 'habitTemplate', 'experiment', 'appSessionLog', 'userEvent', 'insightsCache', 'aiDailyUsage', 'studyMember', 'studyParticipant', 'medication', 'medicationDose', 'labResult', 'timelineShare', 'shareCard']
        .map(name => [name, { findUnique: vi.fn(), findMany: vi.fn() }]),
));
vi.mock('@/lib/prisma', () => ({ prisma }));
import { buildUserExport } from './export.service';

beforeEach(() => {
    vi.resetAllMocks();
    for (const model of Object.values(prisma)) model.findMany.mockResolvedValue([]);
    prisma.user.findUnique.mockResolvedValue({ id: 'owner', aiConsent: true, aiConsentAt: 'synthetic-consent' });
    prisma.insightsCache.findUnique.mockResolvedValue({ aiData: { findings: [] } });
    prisma.aiDailyUsage.findMany.mockResolvedValue([{ day: '2026-10-07', reservedUsd: 0.01 }]);
    prisma.medication.findMany.mockResolvedValue([{ id: 'm1', userId: 'owner', substance: 'Example', archived: true }]);
    prisma.medicationDose.findMany.mockResolvedValue([{ id: 'd1', userId: 'owner', medicationId: 'm1', revisions: [{ revision: 1 }, { revision: 2 }] }]);
    prisma.labResult.findMany.mockResolvedValue([]);
    prisma.timelineShare.findMany.mockResolvedValue([{ id: 'share-1', periodStart: new Date('2026-11-03'), periodEnd: new Date('2026-12-03'), viewCount: 2 }]);
    prisma.shareCard.findMany.mockResolvedValue([{ id: 'card-1', kind: 'correlation', payload: { kind: 'correlation', n: 21, pValue: 0.004 }, viewCount: 3 }]);
});

describe('full account AI export', () => {
    it('exports consent, generated evidence and reservations for the authenticated owner', async () => {
        const result = await buildUserExport('owner');
        expect(result.user).toMatchObject({ aiConsent: true });
        expect(result.insightsCache).toEqual({ aiData: { findings: [] } });
        expect(result.aiUsage).toEqual([{ day: '2026-10-07', reservedUsd: 0.01 }]);
        expect(result.medications).toEqual([{ id: 'm1', userId: 'owner', substance: 'Example', archived: true }]);
        expect(result.medicationDoses).toEqual([{ id: 'd1', userId: 'owner', medicationId: 'm1', revisions: [{ revision: 1 }, { revision: 2 }] }]);
        expect(result.labResults).toEqual([]);
        expect(result.timelineShares).toEqual([{ id: 'share-1', periodStart: new Date('2026-11-03'), periodEnd: new Date('2026-12-03'), viewCount: 2 }]);
        expect(result.shareCards).toEqual([{ id: 'card-1', kind: 'correlation', payload: { kind: 'correlation', n: 21, pValue: 0.004 }, viewCount: 3 }]);
        const cardQuery = prisma.shareCard.findMany.mock.calls[0][0];
        expect(Object.keys(cardQuery.select)).not.toContain('tokenHash');
        expect(Object.keys(cardQuery.select)).not.toContain('token');
        expect(cardQuery.select).toEqual({
            id: true, kind: true, payload: true, createdAt: true, expiresAt: true,
            revokedAt: true, lastViewedAt: true, viewCount: true,
        });
        // The share hash is the key a live link is matched on: it must never be in an export.
        const shareQuery = prisma.timelineShare.findMany.mock.calls[0][0];
        expect(shareQuery.select).toEqual({
            id: true, periodStart: true, periodEnd: true, includeMedications: true, includeLabs: true,
            includeSymptoms: true, createdAt: true, expiresAt: true, revokedAt: true, lastViewedAt: true,
            viewCount: true,
        });
        expect(Object.keys(shareQuery.select)).not.toContain('tokenHash');
        expect(Object.keys(shareQuery.select)).not.toContain('token');
        expect(JSON.stringify(result)).not.toContain('tokenHash');
        expect(prisma.labResult.findMany).toHaveBeenCalledWith({ where: { userId: 'owner' }, orderBy: { collectedAt: 'asc' } });
        expect(prisma.medicationDose.findMany).toHaveBeenCalledWith(expect.objectContaining({ include: { revisions: { orderBy: { revision: 'asc' } } } }));
        expect(prisma.experiment.findMany).toHaveBeenCalledWith(expect.objectContaining({ include: { assignments: true, attestations: true } }));
        expect(prisma.studyParticipant.findMany).toHaveBeenCalledWith(expect.objectContaining({ include: expect.objectContaining({ consent: true }) }));
        expect(prisma.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({
            where: { id: 'owner' }, select: expect.objectContaining({ aiConsent: true, aiConsentAt: true }),
        }));
        for (const [name, model] of Object.entries(prisma)) {
            const call = (name === 'user' || name === 'insightsCache' ? model.findUnique : model.findMany).mock.calls[0][0];
            expect(call.where).toEqual(name === 'user' ? { id: 'owner' } : { userId: 'owner' });
        }
    });
});
