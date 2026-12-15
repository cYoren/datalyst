import { afterEach, describe, expect, it, vi } from 'vitest';
import { internalApiErrorResponse } from './apiErrors';

afterEach(() => vi.restoreAllMocks());
describe('internalApiErrorResponse', () => {
    it('maps database failures without logging or returning sensitive messages', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const response = internalApiErrorResponse(Object.assign(new Error('secret value'), { code: 'P2022' }), 'dashboard');
        expect(response.status).toBe(503);
        const body = await response.json();
        expect(body).toMatchObject({ code: 'DATABASE_SCHEMA_OUTDATED' });
        expect(body.requestId).toBeTypeOf('string');
        expect(JSON.stringify(body)).not.toContain('secret value');
        expect(JSON.stringify(log.mock.calls)).not.toContain('secret value');
    });
    it('keeps unknown failures generic', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const response = internalApiErrorResponse(new Error('private details'), 'dashboard');
        expect(response.status).toBe(500);
        expect(JSON.stringify(await response.json())).not.toContain('private details');
    });
});
