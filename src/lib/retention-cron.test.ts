// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { RETENTION_URL, buildScheduledRetentionRequest } from './retention-cron';

/**
 * The retention route accepts the secret only as a bearer header on POST. The scheduled
 * handler used to build a bare `Request`, which is a GET, so every run was a 405 and the
 * purge stopped without saying so.
 */
describe('buildScheduledRetentionRequest', () => {
    it('is a POST, because the route exports no GET handler', () => {
        expect(buildScheduledRetentionRequest('purge-secret').method).toBe('POST');
    });

    it('carries the secret as a bearer header and never in the URL', () => {
        const request = buildScheduledRetentionRequest('purge-secret');
        expect(request.headers.get('authorization')).toBe('Bearer purge-secret');
        expect(request.url).toBe(RETENTION_URL);
        expect(request.url).not.toContain('purge-secret');
    });

    it('sends no authorization header when the secret is unset', () => {
        const request = buildScheduledRetentionRequest(undefined);
        expect(request.method).toBe('POST');
        expect(request.headers.get('authorization')).toBeNull();
    });
});
