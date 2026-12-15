// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
    getUser: vi.fn(),
    setSession: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({ auth: { getUser: mock.getUser, setSession: mock.setSession } }),
}));

import { POST } from './route';
import { NextRequest } from 'next/server';

const post = (body: unknown) =>
    POST(new NextRequest('http://localhost/api/auth/native-session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
    }));

beforeEach(() => {
    vi.clearAllMocks();
    mock.setSession.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
});

describe('POST /api/auth/native-session', () => {
    it('refuses a token the provider does not recognise, before setting a session', async () => {
        mock.getUser.mockResolvedValue({ data: { user: null }, error: { message: 'invalid JWT' } });
        const response = await post({ accessToken: 'not-a-token', refreshToken: 'also-not' });
        expect(response.status).toBe(401);
        expect(mock.getUser).toHaveBeenCalledWith('not-a-token');
        expect(mock.setSession).not.toHaveBeenCalled();
    });

    it('sets the session for a token the provider verifies', async () => {
        mock.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
        const response = await post({ accessToken: 'good.access.token', refreshToken: 'good-refresh' });
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ userId: 'user-1' });
        expect(mock.setSession).toHaveBeenCalledWith({ access_token: 'good.access.token', refresh_token: 'good-refresh' });
    });

    it('still requires both halves of the payload', async () => {
        const response = await post({ accessToken: 'only-one' });
        expect(response.status).toBe(400);
        expect(mock.getUser).not.toHaveBeenCalled();
    });
});
