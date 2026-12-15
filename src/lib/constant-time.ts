import { timingSafeEqual } from 'crypto';

/**
 * Compare a secret supplied by a caller with the expected one without leaking its
 * length or content through timing. Buffer lengths must match before
 * `timingSafeEqual` will look at the bytes, so the length check comes first (it is
 * not the secret: a caller can measure the length of its own input).
 */
export function safeEqual(given: string | null | undefined, expected: string): boolean {
    if (!given) return false;
    const actual = Buffer.from(given, 'utf8');
    const wanted = Buffer.from(expected, 'utf8');
    if (actual.length !== wanted.length) return false;
    return timingSafeEqual(actual, wanted);
}
