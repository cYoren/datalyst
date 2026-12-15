import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { invalidInputResponse, parseJsonBody, parseQuery, parseRouteParams, routeIdSchema } from './api-validation';

describe('API validation helpers', () => {
    it('returns a consistent flat-string invalid-input response', async () => {
        const response = invalidInputResponse(z.object({ id: z.string() }).safeParse({}).error!);
        expect(response.status).toBe(400);
        const body = await response.json();
        expect(typeof body.error).toBe('string');
        expect(body).toMatchObject({
            code: 'invalid_input',
        });
        expect(Array.isArray(body.issues)).toBe(true);
    });

    it('parses JSON, query, and route parameters through the supplied schemas', async () => {
        const body = await parseJsonBody(
            new Request('http://localhost', { method: 'POST', body: JSON.stringify({ name: 'Datalyst' }) }),
            z.object({ name: z.string().min(1) }),
        );
        const query = parseQuery(new Request('http://localhost/api?days=30'), z.object({ days: z.string() }));
        const params = await parseRouteParams(Promise.resolve({ id: 'entry-1' }), z.object({ id: routeIdSchema }));

        expect(body.success && body.data.name).toBe('Datalyst');
        expect(query.success && query.data.days).toBe('30');
        expect(params.success && params.data.id).toBe('entry-1');
    });

    it('rejects malformed route identifiers', () => {
        expect(routeIdSchema.safeParse('').success).toBe(false);
        expect(routeIdSchema.safeParse('x'.repeat(201)).success).toBe(false);
    });
});
