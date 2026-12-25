/**
 * Creating and reading public result cards.
 *
 * The summary is computed on the server from the session owner's own data. A caller can
 * choose the kind and whether tracker names are included, and nothing else.
 */

import { prisma } from '@/lib/prisma';
import {
    generateShareToken,
    hashShareToken,
    isShareToken,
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

export interface ShareCardSummary {
    id: string;
    kind: string;
    createdAt: Date;
    viewCount: number;
}

export type CreateShareCardResult =
    | { ok: true; token: string; card: ShareCardSummary }
    | { ok: false; reason: 'no_data' };

export interface PublicShareCard {
    payload: ShareCardPayload;
    createdAt: Date;
}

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
    if (totalDays <= 0) return null;
    const payload: StreakSharePayload = { kind: 'streak', currentStreak, totalDays };
    return payload;
}

/** Creates a card for the session owner and returns the plaintext token once. */
export async function createShareCard(
    userId: string,
    input: ShareCardInput,
    now: Date = new Date(),
): Promise<CreateShareCardResult> {
    const payload = await buildPayload(userId, input);
    if (!payload) return { ok: false, reason: 'no_data' };

    const { token, tokenHash } = generateShareToken();
    const card = await prisma.shareCard.create({
        data: {
            userId,
            tokenHash,
            kind: payload.kind,
            payload,
            createdAt: now,
        },
        select: { id: true, kind: true, createdAt: true, viewCount: true },
    });
    return { ok: true, token, card };
}

async function loadPublicCard(token: string): Promise<(PublicShareCard & { id: string }) | null> {
    if (!isShareToken(token)) return null;
    const row = await prisma.shareCard.findUnique({
        where: { tokenHash: hashShareToken(token) },
        select: {
            id: true,
            payload: true,
            createdAt: true,
            user: { select: { healthDataConsent: true } },
        },
    });
    if (!row || !row.user.healthDataConsent) return null;
    const payload = parseShareCardPayload(row.payload);
    if (!payload) return null;
    return { id: row.id, payload, createdAt: row.createdAt };
}

/** Reads a card without counting a view, for metadata and Open Graph image generation. */
export async function findPublicShareCard(token: string): Promise<PublicShareCard | null> {
    const card = await loadPublicCard(token);
    return card ? { payload: card.payload, createdAt: card.createdAt } : null;
}

/** Reads a card for the public page and counts the view, like the shared timeline does. */
export async function readPublicShareCard(
    token: string,
    now: Date = new Date(),
): Promise<PublicShareCard | null> {
    const card = await loadPublicCard(token);
    if (!card) return null;

    await prisma.shareCard
        .update({ where: { id: card.id }, data: { lastViewedAt: now, viewCount: { increment: 1 } } })
        .catch(() => { /* a counter must never stop the page from rendering */ });

    return { payload: card.payload, createdAt: card.createdAt };
}
