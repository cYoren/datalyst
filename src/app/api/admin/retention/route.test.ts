// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const purge = vi.hoisted(() => vi.fn());
vi.mock('@/lib/retention', () => ({ purgeRetention: purge }));

import { POST } from './route';

// A GET export does not exist, so Next answers 405; importing the module is enough to
// prove the route no longer exports a handler that would purge.
import * as route from './route';

const request = (url: string, init?: ConstructorParameters<typeof NextRequest>[1]) =>
    new NextRequest(url, init);

beforeEach(() => {
    vi.stubEnv('RETENTION_TASK_SECRET', 'purge-secret');
    purge.mockResolvedValue({ runAt: '2026-11-24T00:00:00.000Z', deleted: {} });
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
});

describe('POST /api/admin/retention', () => {
    it('purges when the secret arrives as a bearer header', async () => {
        const response = await POST(request('http://localhost/api/admin/retention', {
            method: 'POST',
            headers: { authorization: 'Bearer purge-secret' },
        }));
        expect(response.status).toBe(200);
        expect(purge).toHaveBeenCalledOnce();
    });

    it('refuses the secret in the query string', async () => {
        const response = await POST(request('http://localhost/api/admin/retention?secret=purge-secret', {
            method: 'POST',
        }));
        expect(response.status).toBe(401);
        expect(purge).not.toHaveBeenCalled();
    });

    it('refuses a wrong or missing secret', async () => {
        expect((await POST(request('http://localhost/api/admin/retention', { method: 'POST' }))).status).toBe(401);
        expect((await POST(request('http://localhost/api/admin/retention', {
            method: 'POST',
            headers: { authorization: 'Bearer wrong-secret' },
        }))).status).toBe(401);
        expect(purge).not.toHaveBeenCalled();
    });

    it('exports POST and has no GET handler', () => {
        expect(typeof route.POST).toBe('function');
        expect('GET' in route).toBe(false);
    });
});
