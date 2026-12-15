// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const createEntry = vi.hoisted(() => vi.fn());
vi.mock('@/services/entry.service', () => ({ EntryService: { createEntry } }));
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({
        auth: { getUser: async () => ({ data: { user: { id: 'user-1' } }, error: null }) },
    }),
}));

import { POST } from './route';
import { ServiceError } from '@/lib/error-utils';

const body = {
    habitId: 'ckx1234567890123456789012',
    logicalDate: '2026-11-23T00:00:00.000Z',
    subvariableEntries: [{ subvariableId: 'ckx0987654321098765432109', numericValue: 99 }],
};
const post = () => POST(new Request('http://localhost/api/entries', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
}));

beforeEach(() => vi.clearAllMocks());

describe('POST /api/entries', () => {
    it('answers 400 when a body variable belongs to another tracker', async () => {
        createEntry.mockRejectedValue(new ServiceError('subvariable_not_in_tracker', 400));
        const response = await post();
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: 'subvariable_not_in_tracker' });
    });

    it('answers 201 when the service accepts the entry', async () => {
        createEntry.mockResolvedValue({ id: 'entry-1' });
        const response = await post();
        expect(response.status).toBe(201);
    });
});
