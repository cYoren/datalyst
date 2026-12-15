// The retention purge is scheduled by the Cloudflare worker (`cloudflare-worker.ts`, cron in
// `wrangler.jsonc`), not by Vercel. The route accepts the secret only as a bearer header and
// only on POST, so the scheduled request must say both: a `new Request(url, { headers })` is
// a GET, and the route answers 405, which stops the purge without saying so.
export const RETENTION_URL = 'https://www.datalyst.one/api/admin/retention';

export function buildScheduledRetentionRequest(secret: string | undefined): Request {
    return new Request(RETENTION_URL, {
        method: 'POST',
        headers: secret ? { authorization: `Bearer ${secret}` } : undefined,
    });
}
