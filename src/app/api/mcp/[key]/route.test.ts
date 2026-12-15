// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GET, POST } from './route';

describe('MCP with key in the path', () => {
    it('refuses the URL transport instead of serving it', async () => {
        const response = await POST();
        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({ error: 'key_in_url' });
        expect(response.headers.get('Cache-Control')).toBe('no-store');
    });

    it('answers every method on the old URL form the same way', async () => {
        expect((await GET()).status).toBe(401);
        expect(await (await GET()).json()).toEqual({ error: 'key_in_url' });
    });
});
