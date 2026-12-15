// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { rejectCrossOrigin } from './require-same-origin';

const request = (method: string, origin?: string, url = 'https://www.datalyst.one/api/habits') =>
    new NextRequest(url, { method, headers: origin ? { origin } : undefined });

afterEach(() => vi.unstubAllEnvs());

describe('rejectCrossOrigin', () => {
    it.each(['GET', 'HEAD', 'OPTIONS'])('never inspects %s', (method) => {
        expect(rejectCrossOrigin(request(method, 'https://evil.example'))).toBeNull();
    });

    it('allows a request with no Origin header (non-browser client)', () => {
        expect(rejectCrossOrigin(request('POST'))).toBeNull();
    });

    it('allows the origin the request reached', () => {
        expect(rejectCrossOrigin(request('POST', 'https://www.datalyst.one'))).toBeNull();
    });

    it('allows the configured app origin', () => {
        vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://app.example');
        expect(rejectCrossOrigin(request('POST', 'https://app.example'))).toBeNull();
    });

    it.each(['capacitor://localhost', 'ionic://localhost'])('allows the native shell origin %s', (origin) => {
        expect(rejectCrossOrigin(request('POST', origin))).toBeNull();
    });

    it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('refuses a %s from another origin', async (method) => {
        const response = rejectCrossOrigin(request(method, 'https://evil.example'));
        expect(response?.status).toBe(403);
        expect(await response?.json()).toEqual({ error: 'cross_origin_rejected' });
    });
});
