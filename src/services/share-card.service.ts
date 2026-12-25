/**
 * Creating, listing, revoking and reading public result cards.
 *
 * The summary is computed on the server from the session owner's own data. A caller can
 * choose the kind and whether tracker names are included, and nothing else.
 */

import type { Prisma } from '@prisma/client';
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
    shareWindow,
} from '@/lib/timeline-share';
import {
    parseShareCardPayload,
    type CorrelationSharePayload,
    type ShareCardInput,
    type ShareCardPayload,
    type StreakSharePayload,
} from '@/lib/share-card';
import { firstRealCorrelation } from '@/lib/paywall';
import { DashboardService } from '@/services/dashboard.service';
import { StatsService } from '@/services/stats.service';

type CorrelationLike = {
    variable1: { habit: string };
    variable2: { habit: string };
    pValue: number;
    n: number;
    coefficient?: number;
};

type ShareCardClient = Pick<Prisma.TransactionClient, 'shareCard'>;

export interface ShareCardSummary {
    id: string;
    kind: string;
    createdAt: Date;
    expiresAt: Date;
    revokedAt: Date | null;
    lastViewedAt: Date | null;
    viewCount: number;
}

export type CreateShareCardResult =
    | { ok: true; token: string; card: ShareCardSummary }
    | { ok: false; reason: 'no_data' | 'too_many' };

export interface PublicShareCard {
    payload: ShareCardPayload;
    createdAt: Date;
}

const summarySelect = {
    id: true,
    kind: true,
    createdAt: true,
    expiresAt: true,
    revokedAt: true,
    lastViewedAt: true,
    viewCount: true,
} as const;

function namesFrom(correlation: CorrelationLike): [string, string] | undefined {
    const first = correlation.variable1?.habit?.trim();
    const second = correlation.variable2?.habit?.trim();
    if (!first || !second) return undefined;
    return [first, second];
}

async function firstSharedCorrelation(userId: string): Promise<CorrelationLike | null> {
    const cached = await prisma.insightsCache.findUnique({
        where: { userId },
        select: { data: true },
    });
    const cachedCorrelations = (cached?.data as { correlations?: unknown } | null)?.correlations;
    if (Array.isArray(cachedCorrelations)) {
        const match = firstRealCorrelation(cachedCorrelations as CorrelationLike[]);
        if (match) return match;
    }

    const fresh = await StatsService.calculateGlobalCorrelations(userId);
    return firstRealCorrelation(fresh as CorrelationLike[]);
}

async function buildPayload(userId: string, input: ShareCardInput): Promise<ShareCardPayload | null> {
    if (input.kind === 'correlation') {
        const correlation = await firstSharedCorrelation(userId);
        if (!correlation) return null;
        const payload: CorrelationSharePayload = {
            kind: 'correlation',
            n: correlation.n,
            pValue: correlation.pValue,
        };
        if (typeof correlation.coefficient === 'number' && Number.isFinite(correlation.coefficient)) {
            payload.coefficient = correlation.coefficient;
        }
        if (input.includeNames) {
            const names = namesFrom(correlation);
            if (names) payload.names = names;
        }
        return payload;
    }

    const [currentStreak, totalDays] = await Promise.all([
        DashboardService.calculateUserStreak(userId),
        DashboardService.getTotalLoggingDays(userId),
    ]);
    if (currentStreak <= 0 || totalDays <= 0) return null;
    const payload: StreakSharePayload = { kind: 'streak', currentStreak, totalDays };
    return payload;
}

/**
 * Creates a card for the session owner and returns the plaintext token once. The open-card
 * cap is checked in the same transaction as the insert, under the owner's row lock.
 */
export async function createShareCard(
    userId: string,
    input: ShareCardInput,
    now: Date = new Date(),
): Promise<CreateShareCardResult> {
    const payload = await buildPayload(userId, input);
    if (!payload) return { ok: false, reason: 'no_data' };

    const { token, tokenHash } = generateShareToken();
    const { expiresAt } = shareWindow(30, input.expiresInDays, now);
    return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
        const open = await tx.shareCard.count({
            where: { userId, revokedAt: null, expiresAt: { gt: now } },
        });
        if (open >= MAX_ACTIVE_SHARES) return { ok: false, reason: 'too_many' } as const;

        const card = await tx.shareCard.create({
            data: {
                userId,
                tokenHash,
                kind: payload.kind,
                payload,
                createdAt: now,
                expiresAt,
            },
            select: summarySelect,
        });
        return { ok: true, token, card } as const;
    });
}

/** The owner sees what is open and when it expires; the token and its hash never leave the server. */
export async function listShareCards(userId: string): Promise<ShareCardSummary[]> {
    return prisma.shareCard.findMany({
        where: { userId },
        select: summarySelect,
        orderBy: { createdAt: 'desc' },
        take: 50,
    });
}

/** Revocation is immediate: every read checks the row on the server. */
export async function revokeShareCard(userId: string, shareId: string, now: Date = new Date()): Promise<boolean> {
    const { count } = await prisma.shareCard.updateMany({
        where: { id: shareId, userId, revokedAt: null },
        data: { revokedAt: now },
    });
    return count > 0;
}

/** Closes every open card a person has, called when health-data consent is withdrawn. */
export async function revokeOpenShareCards(
    userId: string,
    now: Date = new Date(),
    client: ShareCardClient = prisma,
): Promise<number> {
    const { count } = await client.shareCard.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
    });
    return count;
}

async function loadPublicCard(token: string, now: Date): Promise<(PublicShareCard & { id: string }) | null> {
    if (!isShareToken(token)) return null;
    const row = await prisma.shareCard.findUnique({
        where: { tokenHash: hashShareToken(token) },
        select: {
            id: true,
            payload: true,
            createdAt: true,
            expiresAt: true,
            revokedAt: true,
            user: { select: { healthDataConsent: true } },
        },
    });
    if (!row || !row.user.healthDataConsent || !isShareReadable(row, now)) return null;
    const payload = parseShareCardPayload(row.payload);
    if (!payload) return null;
    return { id: row.id, payload, createdAt: row.createdAt };
}

/** Reads a card without counting a view, for metadata and Open Graph image generation. */
export async function findPublicShareCard(token: string, now: Date = new Date()): Promise<PublicShareCard | null> {
    const card = await loadPublicCard(token, now);
    return card ? { payload: card.payload, createdAt: card.createdAt } : null;
}

/** Reads a card for the public page and counts the view, like the shared timeline does. */
export async function readPublicShareCard(
    token: string,
    now: Date = new Date(),
): Promise<PublicShareCard | null> {
    const card = await loadPublicCard(token, now);
    if (!card) return null;

    await prisma.shareCard
        .update({ where: { id: card.id }, data: { lastViewedAt: now, viewCount: { increment: 1 } } })
        .catch(() => { /* a counter must never stop the page from rendering */ });

    return { payload: card.payload, createdAt: card.createdAt };
}

/**
 * Public reads are counted per client: a script cannot walk token space here. The subject holds
 * a truncated SHA-256 of the address, not the address, so the counter row is not a log of who
 * opened which link.
 */
export async function allowPublicShareCardRead(address: string): Promise<boolean> {
    const result = await checkSubjectRateLimit(`share-card:${hashShareAddress(address)}`, PUBLIC_SHARE_RATE_LIMIT);
    return result.allowed;
}
