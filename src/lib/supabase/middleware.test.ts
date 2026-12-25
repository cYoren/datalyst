// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }));
import { updateSession } from './middleware';
describe('public crawler files', () => {
    it.each(['/extension', '/sitemap.xml', '/robots.txt', '/opengraph-image', '/twitter-image'])('serves %s without sending anonymous visitors to login', async path => {
        const response = await updateSession(new NextRequest(`http://localhost${path}`));
        expect(response.status).toBe(200);
        expect(response.headers.get('location')).toBeNull();
    });
});

describe('anonymous shared results routing', () => {
    it.each(['/share/synthetic-slug', '/api/og/synthetic-slug'])('allows %s through to its public-data authorization', async path => {
        const response = await updateSession(new NextRequest(`http://localhost${path}`));
        expect(response.status).toBe(200);
        expect(response.headers.get('location')).toBeNull();
    });
    it.each(['/share/timeline/synthetic-token', '/share/card/synthetic-token', '/api/og/card/synthetic-token'])('allows %s without a session, because the token is the credential', async path => {
        const response = await updateSession(new NextRequest(`http://localhost${path}`));
        expect(response.status).toBe(200);
        expect(response.headers.get('location')).toBeNull();
    });
    it.each(['/lab/synthetic', '/api/experiments/synthetic/sharing', '/share/synthetic/extra', '/api/og/synthetic/extra', '/share/timeline/synthetic-token/extra'])('keeps %s authenticated', async path => {
        const response = await updateSession(new NextRequest(`http://localhost${path}`));
        expect(response.headers.get('location')).toContain('/login');
    });
});

describe('cross-origin guard in updateSession', () => {
    it('refuses a state-changing request from another origin with 403', async () => {
        const response = await updateSession(new NextRequest('http://localhost/api/habits', {
            method: 'POST',
            headers: { origin: 'https://evil.example' },
        }));
        expect(response.status).toBe(403);
        expect(response.headers.get('location')).toBeNull();
        expect(await response.json()).toEqual({ error: 'cross_origin_rejected' });
    });

    it('lets the app own origin reach the auth gate', async () => {
        const response = await updateSession(new NextRequest('http://localhost/api/habits', {
            method: 'POST',
            headers: { origin: 'http://localhost' },
        }));
        expect(response.headers.get('location')).toContain('/login');
    });

    it('lets a client without an Origin header reach the auth gate', async () => {
        const response = await updateSession(new NextRequest('http://localhost/api/user/import', {
            method: 'POST',
        }));
        expect(response.headers.get('location')).toContain('/login');
    });
});
