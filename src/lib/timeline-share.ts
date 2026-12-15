/**
 * Timeline share links: the token, its hash, and the window a link may read.
 *
 * This is health data, so the rules are fixed here instead of in the route:
 *   - the token is 256 random bits, URL-safe, and only its SHA-256 is stored;
 *   - the period is 30, 90 or 180 days back from creation and never grows;
 *   - a link expires in at most 90 days and can be revoked at any moment.
 *
 * A high-entropy random token needs no salt or KDF, the same reasoning
 * `src/lib/agent-auth.ts` uses for API keys: a fast hash keeps the lookup
 * constant-time and a dump cannot be turned back into working links.
 */

import { createHash, randomBytes } from 'crypto';
import { z } from 'zod';

/** 32 bytes is 256 bits, well above the 128-bit floor, and 43 base64url characters. */
export const SHARE_TOKEN_BYTES = 32;
export const SHARE_TOKEN_LENGTH = 43;
const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const SHARE_PERIOD_DAYS = [30, 90, 180] as const;
export type SharePeriodDays = (typeof SHARE_PERIOD_DAYS)[number];

export const SHARE_EXPIRY_DAYS = [7, 14, 30] as const;
export type ShareExpiryDays = (typeof SHARE_EXPIRY_DAYS)[number];

/** No link lives longer than this, whatever a caller sends. */
export const MAX_SHARE_EXPIRY_DAYS = 90;
export const MAX_ACTIVE_SHARES = 10;

/** One clinician opening the page a few times a minute is normal; a script is not. */
export const PUBLIC_SHARE_RATE_LIMIT = 60;

const DAY_MS = 86_400_000;

/** Creates a token. The plaintext is returned once and never stored. */
export function generateShareToken() {
    const token = randomBytes(SHARE_TOKEN_BYTES).toString('base64url');
    return { token, tokenHash: hashShareToken(token) };
}

export function hashShareToken(token: string): string {
    return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Cheap shape check before a hash lookup, so a garbage path never reaches the database. */
export function isShareToken(value: unknown): value is string {
    return typeof value === 'string' && SHARE_TOKEN_PATTERN.test(value);
}

export interface ShareWindow {
    periodStart: Date;
    periodEnd: Date;
    expiresAt: Date;
}

/**
 * The exact window a new link may read, computed once at creation so the
 * consent the person gave cannot silently widen later.
 */
export function shareWindow(periodDays: number, expiryDays: number, now: Date = new Date()): ShareWindow {
    const period = clampDays(periodDays, SHARE_PERIOD_DAYS, SHARE_PERIOD_DAYS[0]);
    const expiry = clampDays(expiryDays, SHARE_EXPIRY_DAYS, SHARE_EXPIRY_DAYS[2]);
    return {
        periodStart: new Date(now.getTime() - period * DAY_MS),
        periodEnd: new Date(now.getTime()),
        expiresAt: new Date(now.getTime() + Math.min(expiry, MAX_SHARE_EXPIRY_DAYS) * DAY_MS),
    };
}

function clampDays(value: number, allowed: readonly number[], fallback: number): number {
    return allowed.includes(value) ? value : fallback;
}

/** A link is readable only while it is neither revoked nor expired. */
export function isShareReadable(
    share: { revokedAt: Date | null; expiresAt: Date },
    now: Date = new Date(),
): boolean {
    return share.revokedAt === null && share.expiresAt.getTime() > now.getTime();
}

/**
 * The name on the public page: the person's first name, never their email
 * and never an account id. A name that is blank, or that looks like an
 * address, falls back to the neutral label.
 */
export function shareOwnerLabel(name: string | null | undefined, fallback: string): string {
    const candidate = (name ?? '').trim().split(/\s+/)[0] ?? '';
    if (!candidate || candidate.includes('@')) return fallback;
    return candidate.slice(0, 40);
}

/**
 * The address a rate limit is counted against, reduced to a short hash before it reaches a
 * counter row. The limiter has to remember something; it must not remember who.
 */
export function hashShareAddress(address: string): string {
    return createHash('sha256').update(address, 'utf8').digest('hex').slice(0, 32);
}

/**
 * The client address a rate limit is counted against. Only `hashShareAddress` of it is ever
 * written; the address itself stays in this request. `cf-connecting-ip` is the value Cloudflare
 * sets, and the fallback follows the same first-hop convention as `src/app/api/verify/route.ts`
 * so both limits bucket a caller the same way.
 */
export function callerAddress(headers: Headers): string {
    const direct = headers.get('cf-connecting-ip')?.trim();
    if (direct) return direct;
    const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    return forwarded || 'unknown';
}

export const timelineShareInput = z.object({
    periodDays: z.union([z.literal(30), z.literal(90), z.literal(180)]),
    expiresInDays: z.union([z.literal(7), z.literal(14), z.literal(30)]).default(30),
    includeMedications: z.boolean().default(true),
    includeLabs: z.boolean().default(true),
    includeSymptoms: z.boolean().default(false),
}).strict().refine(
    (value) => value.includeMedications || value.includeLabs || value.includeSymptoms,
    { message: 'Choose at least one kind of record', path: ['includeMedications'] },
);

export type TimelineShareInput = z.infer<typeof timelineShareInput>;
