import { describe, expect, it } from 'vitest';
import {
    MAX_SHARE_EXPIRY_DAYS,
    SHARE_TOKEN_LENGTH,
    callerAddress,
    generateShareToken,
    hashShareAddress,
    hashShareToken,
    isShareReadable,
    isShareToken,
    shareOwnerLabel,
    shareWindow,
    timelineShareInput,
} from './timeline-share';

const DAY = 86_400_000;

describe('share tokens', () => {
    it('makes a URL-safe token of at least 128 bits and stores only its hash', () => {
        const { token, tokenHash } = generateShareToken();
        expect(token).toHaveLength(SHARE_TOKEN_LENGTH);
        expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
        // 32 base64url characters carry 192 bits; 43 carry 258.
        expect(token.length * 6).toBeGreaterThanOrEqual(256);
        expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
        expect(tokenHash).not.toContain(token);
        expect(hashShareToken(token)).toBe(tokenHash);
    });

    it('never repeats a token', () => {
        const tokens = new Set(Array.from({ length: 200 }, () => generateShareToken().token));
        expect(tokens.size).toBe(200);
    });

    it('hashes the same token the same way and a different token differently', () => {
        expect(hashShareToken('abc')).toBe(hashShareToken('abc'));
        expect(hashShareToken('abc')).not.toBe(hashShareToken('abd'));
    });

    it('rejects a path value that cannot be one of its own tokens before any lookup', () => {
        expect(isShareToken(generateShareToken().token)).toBe(true);
        for (const candidate of ['', 'short', '../etc/passwd', 'a'.repeat(42), `${'a'.repeat(43)}x`, null, 42, ['x']]) {
            expect(isShareToken(candidate), String(candidate)).toBe(false);
        }
    });
});

describe('the window a link may read', () => {
    const now = new Date('2026-12-03T12:00:00.000Z');

    it('ends at creation and starts exactly the chosen number of days back', () => {
        for (const days of [30, 90, 180]) {
            const window = shareWindow(days, 7, now);
            expect(window.periodEnd.toISOString()).toBe(now.toISOString());
            expect(window.periodStart.getTime()).toBe(now.getTime() - days * DAY);
        }
    });

    it('caps a link at the maximum lifetime whatever was asked for', () => {
        expect(shareWindow(30, 30, now).expiresAt.getTime()).toBe(now.getTime() + 30 * DAY);
        expect(shareWindow(30, 500, now).expiresAt.getTime()).toBe(now.getTime() + 30 * DAY);
        expect(MAX_SHARE_EXPIRY_DAYS).toBe(90);
        expect(shareWindow(30, 365, now).expiresAt.getTime() - now.getTime()).toBeLessThanOrEqual(90 * DAY);
    });

    it('falls back to a known period instead of inventing one', () => {
        expect(shareWindow(1000, 30, now).periodStart.getTime()).toBe(now.getTime() - 30 * DAY);
    });
});

describe('readability', () => {
    const now = new Date('2026-12-03T00:00:00.000Z');

    it('reads only while neither revoked nor expired', () => {
        expect(isShareReadable({ revokedAt: null, expiresAt: new Date(now.getTime() + DAY) }, now)).toBe(true);
        expect(isShareReadable({ revokedAt: null, expiresAt: now }, now)).toBe(false);
        expect(isShareReadable({ revokedAt: now, expiresAt: new Date(now.getTime() + DAY) }, now)).toBe(false);
    });
});

describe('the name shown to a clinician', () => {
    it('shows the first name and never an address or an id', () => {
        expect(shareOwnerLabel('Maria Aparecida Silva', 'Patient')).toBe('Maria');
        expect(shareOwnerLabel('   Joana  ', 'Patient')).toBe('Joana');
        expect(shareOwnerLabel(null, 'Patient')).toBe('Patient');
        expect(shareOwnerLabel('', 'Patient')).toBe('Patient');
        expect(shareOwnerLabel('   ', 'Patient')).toBe('Patient');
        expect(shareOwnerLabel('maria@example.com', 'Patient')).toBe('Patient');
        expect(shareOwnerLabel('x'.repeat(100), 'Patient')).toHaveLength(40);
    });
});

describe('the creation payload', () => {
    it('accepts the documented choices and defaults the rest', () => {
        const parsed = timelineShareInput.parse({ periodDays: 90 });
        expect(parsed).toEqual({
            periodDays: 90,
            expiresInDays: 30,
            includeMedications: true,
            includeLabs: true,
            includeSymptoms: false,
        });
    });

    it('rejects an unknown period, an expiry past the maximum and unknown keys', () => {
        expect(timelineShareInput.safeParse({ periodDays: 365 }).success).toBe(false);
        expect(timelineShareInput.safeParse({ periodDays: 30, expiresInDays: 365 }).success).toBe(false);
        expect(timelineShareInput.safeParse({ periodDays: 30, userId: 'someone-else' }).success).toBe(false);
    });

    it('refuses a link that would show nothing', () => {
        const empty = timelineShareInput.safeParse({
            periodDays: 30, includeMedications: false, includeLabs: false, includeSymptoms: false,
        });
        expect(empty.success).toBe(false);
    });
});

describe('the address a limit is counted against', () => {
    it('prefers the proxy header and falls back without throwing', () => {
        expect(callerAddress(new Headers({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.9' }))).toBe('203.0.113.7');
        expect(callerAddress(new Headers({ 'x-forwarded-for': '198.51.100.9, 10.0.0.1' }))).toBe('198.51.100.9');
        expect(callerAddress(new Headers())).toBe('unknown');
    });

    it('reduces the address to a short hash that cannot be reversed into it', () => {
        const address = '203.0.113.7';
        const hash = hashShareAddress(address);
        expect(hash).toMatch(/^[0-9a-f]{32}$/);
        expect(hash).not.toContain(address);
        expect(hashShareAddress(address)).toBe(hash);
        expect(hashShareAddress('203.0.113.8')).not.toBe(hash);
    });
});
