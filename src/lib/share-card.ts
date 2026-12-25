/**
 * Public result cards: the payload, the privacy rules and the shared copy.
 *
 * A card stores only the small summary the owner agreed to share. Tracker names are
 * optional and are omitted unless the owner opts in; raw entries, values, notes and the
 * correlation text never enter the payload.
 */

import { z } from 'zod';
import type { Translate } from '@/i18n/translate';

export const shareCardKinds = ['correlation', 'streak'] as const;
export type ShareCardKind = (typeof shareCardKinds)[number];

const correlationPayloadSchema = z.object({
    kind: z.literal('correlation'),
    n: z.number().int().positive(),
    pValue: z.number().finite(),
    coefficient: z.number().finite().optional(),
    /** Tracker names, present only when the owner chose to include them. */
    names: z.tuple([z.string().min(1), z.string().min(1)]).optional(),
});

const streakPayloadSchema = z.object({
    kind: z.literal('streak'),
    currentStreak: z.number().int().nonnegative(),
    totalDays: z.number().int().nonnegative(),
});

const shareCardPayloadSchema = z.discriminatedUnion('kind', [
    correlationPayloadSchema,
    streakPayloadSchema,
]);

export type CorrelationSharePayload = z.infer<typeof correlationPayloadSchema>;
export type StreakSharePayload = z.infer<typeof streakPayloadSchema>;
export type ShareCardPayload = z.infer<typeof shareCardPayloadSchema>;

export const shareCardExpiryDays = [7, 14, 30] as const;

export const shareCardInput = z.object({
    kind: z.enum(shareCardKinds),
    includeNames: z.boolean().default(false),
    expiresInDays: z.union([z.literal(7), z.literal(14), z.literal(30)]).default(30),
}).strict();

export type ShareCardInput = z.infer<typeof shareCardInput>;

/** Validates the stored JSON before anything renders it. */
export function parseShareCardPayload(value: unknown): ShareCardPayload | null {
    const parsed = shareCardPayloadSchema.safeParse(value);
    return parsed.success ? parsed.data : null;
}

export function formatPValue(pValue: number): string {
    return pValue < 0.001 ? '<0.001' : pValue.toFixed(3);
}

export interface ShareCardStat {
    label: string;
    value: string;
}

export interface ShareCardView {
    badge: string;
    headline: string;
    sentence: string;
    stats: ShareCardStat[];
    shareTitle: string;
    shareText: string;
}

/**
 * The words a card shows and the words the share button sends. Both come from here so
 * the image, the page and the share sheet cannot disagree.
 */
export function shareCardView(payload: ShareCardPayload, t: Translate): ShareCardView {
    if (payload.kind === 'correlation') {
        const days = t('common.units.days', { count: payload.n });
        const named = payload.names;
        const headline = named
            ? t('share.card.correlation.headlineNamed', { first: named[0], second: named[1] })
            : t('share.card.correlation.headline');
        const stats: ShareCardStat[] = [
            { label: t('share.card.stat.pairedDays'), value: days },
            { label: t('share.card.stat.pValue'), value: formatPValue(payload.pValue) },
        ];
        if (payload.coefficient !== undefined) {
            stats.push({ label: t('share.card.stat.correlation'), value: payload.coefficient.toFixed(2) });
        }
        return {
            badge: t('share.card.badge.correlation'),
            headline,
            sentence: t('share.card.correlation.sentence', { days }),
            stats,
            shareTitle: t('share.card.share.correlationTitle'),
            shareText: named
                ? t('share.card.share.correlationNamed', { first: named[0], second: named[1], days })
                : t('share.card.share.correlation', { days }),
        };
    }

    const streakDays = t('common.units.days', { count: payload.currentStreak });
    const totalDays = t('common.units.days', { count: payload.totalDays });
    return {
        badge: t('share.card.badge.streak'),
        headline: t('share.card.streak.headline', { count: payload.currentStreak, days: streakDays }),
        sentence: t('share.card.streak.sentence', { days: totalDays }),
        stats: [
            { label: t('share.card.stat.currentStreak'), value: streakDays },
            { label: t('share.card.stat.daysLogged'), value: totalDays },
        ],
        shareTitle: t('share.card.share.streakTitle'),
        shareText: t('share.card.share.streak', { days: streakDays }),
    };
}
