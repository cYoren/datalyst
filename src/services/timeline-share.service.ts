/**
 * Reading and writing timeline share links.
 *
 * Every public query is scoped by the share row itself: the owner id, the fixed
 * period and the include flags all come from the database, never from the
 * request. A caller can choose a token and nothing else.
 */

import { prisma } from '@/lib/prisma';
import { checkSubjectRateLimit } from '@/lib/rate-limit';
import {
    MAX_ACTIVE_SHARES,
    PUBLIC_SHARE_RATE_LIMIT,
    generateShareToken,
    hashShareAddress,
    hashShareToken,
    isShareReadable,
    isShareToken,
    shareOwnerLabel,
    shareWindow,
    type TimelineShareInput,
} from '@/lib/timeline-share';
import type { Prisma } from '@prisma/client';

/** The share table, whether the client is the pool or a transaction inside it. */
type ShareClient = Pick<Prisma.TransactionClient, 'timelineShare'>;

export interface TimelineShareSummary {
    id: string;
    periodStart: Date;
    periodEnd: Date;
    includeMedications: boolean;
    includeLabs: boolean;
    includeSymptoms: boolean;
    createdAt: Date;
    expiresAt: Date;
    revokedAt: Date | null;
    lastViewedAt: Date | null;
    viewCount: number;
}

/** The owner sees what a link covers; the token and its hash never leave the server. */
const summarySelect = {
    id: true,
    periodStart: true,
    periodEnd: true,
    includeMedications: true,
    includeLabs: true,
    includeSymptoms: true,
    createdAt: true,
    expiresAt: true,
    revokedAt: true,
    lastViewedAt: true,
    viewCount: true,
} as const;

export interface ShareMedication {
    name: string;
    formulation: string | null;
    strength: string | null;
    dose: string | null;
    route: string | null;
    schedule: string | null;
    /** A stopped medicine stays on the list when it was taken during the period. */
    archived: boolean;
    taken: number;
    skipped: number;
    missed: number;
}

export interface ShareDose {
    occurredAt: Date;
    timeZone: string;
    medication: string;
    amount: string | null;
    status: string;
}

export interface ShareLabResult {
    name: string;
    value: string;
    unit: string | null;
    referenceRange: string | null;
    collectedAt: Date;
    source: string;
    provenance: string | null;
}

export interface ShareSymptomPoint {
    date: string;
    value: string;
}

export interface ShareSymptomSeries {
    tracker: string;
    variable: string;
    unit: string | null;
    points: ShareSymptomPoint[];
}

export interface PublicTimelineShare {
    ownerLabel: string;
    periodStart: Date;
    periodEnd: Date;
    createdAt: Date;
    expiresAt: Date;
    includeMedications: boolean;
    includeLabs: boolean;
    includeSymptoms: boolean;
    medications: ShareMedication[];
    doses: ShareDose[];
    labs: ShareLabResult[];
    symptoms: ShareSymptomSeries[];
}

const DOSE_LOG_LIMIT = 200;
const LAB_LIMIT = 200;
const ENTRY_LIMIT = 500;

export async function listTimelineShares(userId: string): Promise<TimelineShareSummary[]> {
    return prisma.timelineShare.findMany({
        where: { userId },
        select: summarySelect,
        orderBy: { createdAt: 'desc' },
        take: 50,
    });
}

export type CreateTimelineShareResult =
    | { ok: true; token: string; share: TimelineShareSummary }
    | { ok: false; reason: 'too_many' };

/**
 * Creates a link, but only while the person has fewer than `MAX_ACTIVE_SHARES` open.
 *
 * The count and the insert are one transaction, and the person's own row is locked first, so
 * two requests arriving together cannot both read nine open links and both insert a tenth.
 * The plaintext token is in the return value only.
 */
export async function createTimelineShare(
    userId: string,
    input: TimelineShareInput,
    now: Date = new Date(),
): Promise<CreateTimelineShareResult> {
    const { token, tokenHash } = generateShareToken();
    const window = shareWindow(input.periodDays, input.expiresInDays, now);
    return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
        const open = await tx.timelineShare.count({
            where: { userId, revokedAt: null, expiresAt: { gt: now } },
        });
        if (open >= MAX_ACTIVE_SHARES) return { ok: false, reason: 'too_many' } as const;

        const share = await tx.timelineShare.create({
            data: {
                userId,
                tokenHash,
                periodStart: window.periodStart,
                periodEnd: window.periodEnd,
                expiresAt: window.expiresAt,
                includeMedications: input.includeMedications,
                includeLabs: input.includeLabs,
                includeSymptoms: input.includeSymptoms,
            },
            select: summarySelect,
        });
        return { ok: true, token, share } as const;
    });
}

/**
 * Closes every open link a person has. Called when health-data consent is withdrawn, so the
 * withdrawal is a write and not only a gate: re-consenting later must not bring a link back,
 * because the row already carries a revocation time.
 */
export async function revokeOpenTimelineShares(
    userId: string,
    now: Date = new Date(),
    client: ShareClient = prisma,
): Promise<number> {
    const { count } = await client.timelineShare.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
    });
    return count;
}

/** Revocation is immediate: every read looks the hash up in the database. */
export async function revokeTimelineShare(userId: string, shareId: string, now: Date = new Date()): Promise<boolean> {
    const { count } = await prisma.timelineShare.updateMany({
        where: { id: shareId, userId, revokedAt: null },
        data: { revokedAt: now },
    });
    return count > 0;
}

/**
 * Reads a shared timeline by its token.
 *
 * Returns null for a token that is unknown, revoked or expired, so the caller
 * cannot tell those apart. Nothing is read for a link that may not be read.
 */
export async function readPublicTimelineShare(
    token: string,
    now: Date = new Date(),
): Promise<PublicTimelineShare | null> {
    if (!isShareToken(token)) return null;

    const share = await prisma.timelineShare.findUnique({
        where: { tokenHash: hashShareToken(token) },
        select: {
            id: true,
            userId: true,
            periodStart: true,
            periodEnd: true,
            includeMedications: true,
            includeLabs: true,
            includeSymptoms: true,
            createdAt: true,
            expiresAt: true,
            revokedAt: true,
            user: { select: { name: true, healthDataConsent: true } },
        },
    });

    // Withdrawing health-data consent keeps the records but must stop every open link at once.
    if (!share || !isShareReadable(share, now) || !share.user.healthDataConsent) return null;

    const userId = share.userId;
    const between = { gte: share.periodStart, lte: share.periodEnd };

    const [medications, doses, labs, entries] = await Promise.all([
        share.includeMedications
            ? prisma.medication.findMany({
                // A medicine created after the window closed is not part of it. There is no
                // archive date to test (only `archived` and a `updatedAt` any edit touches), so a
                // stopped medicine stays bounded by the doses below: it is listed only when it
                // had a dose inside the period.
                where: { userId, createdAt: { lte: share.periodEnd } },
                select: {
                    id: true, substance: true, formulation: true, strength: true, dose: true,
                    doseUnit: true, route: true, schedule: true, archived: true,
                },
                orderBy: { createdAt: 'asc' },
            })
            : Promise.resolve([]),
        share.includeMedications
            ? prisma.medicationDose.findMany({
                where: { userId, occurredAt: between },
                select: {
                    occurredAt: true, timeZone: true, amount: true, unit: true, status: true,
                    medication: { select: { substance: true, formulation: true } },
                },
                orderBy: { occurredAt: 'desc' },
                take: DOSE_LOG_LIMIT,
            })
            : Promise.resolve([]),
        share.includeLabs
            ? prisma.labResult.findMany({
                where: { userId, collectedAt: between },
                select: {
                    name: true, value: true, unit: true, referenceRange: true,
                    collectedAt: true, source: true, provenance: true,
                },
                orderBy: { collectedAt: 'desc' },
                take: LAB_LIMIT,
            })
            : Promise.resolve([]),
        share.includeSymptoms
            ? prisma.habitEntry.findMany({
                where: { userId, logicalDate: between },
                select: {
                    logicalDate: true,
                    habit: { select: { name: true } },
                    subvariableEntries: {
                        select: {
                            rawValue: true, numericValue: true,
                            subvariable: { select: { name: true, unit: true } },
                        },
                    },
                },
                orderBy: { logicalDate: 'asc' },
                take: ENTRY_LIMIT,
            })
            : Promise.resolve([]),
    ]);

    await prisma.timelineShare
        .update({ where: { id: share.id }, data: { lastViewedAt: now, viewCount: { increment: 1 } } })
        .catch(() => { /* a counter must never stop the page from rendering */ });

    return {
        ownerLabel: shareOwnerLabel(share.user?.name, ''),
        periodStart: share.periodStart,
        periodEnd: share.periodEnd,
        createdAt: share.createdAt,
        expiresAt: share.expiresAt,
        includeMedications: share.includeMedications,
        includeLabs: share.includeLabs,
        includeSymptoms: share.includeSymptoms,
        medications: summariseMedications(medications, doses),
        doses: doses.map((dose) => ({
            occurredAt: dose.occurredAt,
            timeZone: dose.timeZone,
            medication: [dose.medication.substance, dose.medication.formulation].filter(Boolean).join(' · '),
            amount: dose.amount == null ? null : `${dose.amount} ${dose.unit ?? ''}`.trim(),
            status: dose.status,
        })),
        labs: labs.map((lab) => ({
            name: lab.name,
            value: lab.value,
            unit: lab.unit,
            referenceRange: lab.referenceRange,
            collectedAt: lab.collectedAt,
            source: lab.source.toLowerCase(),
            provenance: lab.provenance,
        })),
        symptoms: summariseSymptoms(entries),
    };
}

type MedicationRow = {
    id: string; substance: string; formulation: string | null; strength: string | null;
    dose: number | null; doseUnit: string | null; route: string | null; schedule: string | null;
    archived: boolean;
};

type DoseRow = {
    occurredAt: Date; timeZone: string; amount: number | null; unit: string | null; status: string;
    medication: { substance: string; formulation: string | null };
};

/**
 * The list a clinician reads: the medicines being taken now, plus any stopped
 * one that still had doses in the window, each with the counts of what the
 * person logged. No adherence percentage is invented: the denominator of a
 * schedule is not something this record knows.
 */
function summariseMedications(medications: MedicationRow[], doses: DoseRow[]): ShareMedication[] {
    const counts = new Map<string, { taken: number; skipped: number; missed: number }>();
    for (const dose of doses) {
        const key = dose.medication.substance;
        const bucket = counts.get(key) ?? { taken: 0, skipped: 0, missed: 0 };
        if (dose.status === 'taken') bucket.taken += 1;
        else if (dose.status === 'skipped') bucket.skipped += 1;
        else if (dose.status === 'missed') bucket.missed += 1;
        counts.set(key, bucket);
    }

    return medications
        .filter((medication) => !medication.archived || counts.has(medication.substance))
        .map((medication) => {
            const bucket = counts.get(medication.substance) ?? { taken: 0, skipped: 0, missed: 0 };
            return {
                name: medication.substance,
                formulation: medication.formulation,
                strength: medication.strength,
                dose: medication.dose == null
                    ? null
                    : `${medication.dose} ${medication.doseUnit ?? ''}`.trim(),
                route: medication.route,
                schedule: medication.schedule,
                archived: medication.archived,
                ...bucket,
            };
        });
}

type EntryRow = {
    logicalDate: Date;
    habit: { name: string };
    subvariableEntries: Array<{
        rawValue: string | null;
        numericValue: number | null;
        subvariable: { name: string; unit: string | null };
    }>;
};

/** One series per tracker question, oldest day first, so a trend reads top to bottom. */
function summariseSymptoms(entries: EntryRow[]): ShareSymptomSeries[] {
    const series = new Map<string, ShareSymptomSeries>();
    for (const entry of entries) {
        const date = entry.logicalDate.toISOString().slice(0, 10);
        for (const value of entry.subvariableEntries) {
            const key = `${entry.habit.name}::${value.subvariable.name}`;
            const target = series.get(key) ?? {
                tracker: entry.habit.name,
                variable: value.subvariable.name,
                unit: value.subvariable.unit,
                points: [],
            };
            const shown = value.rawValue ?? (value.numericValue == null ? null : String(value.numericValue));
            if (shown !== null) target.points.push({ date, value: shown });
            series.set(key, target);
        }
    }
    return [...series.values()].sort((a, b) => a.tracker.localeCompare(b.tracker) || a.variable.localeCompare(b.variable));
}

/**
 * Public reads are counted per client: a script cannot walk token space here. The subject holds
 * a truncated SHA-256 of the address, not the address, so the counter row is not a log of who
 * opened which link.
 */
export async function allowPublicShareRead(address: string): Promise<boolean> {
    const result = await checkSubjectRateLimit(`share-timeline:${hashShareAddress(address)}`, PUBLIC_SHARE_RATE_LIMIT);
    return result.allowed;
}
