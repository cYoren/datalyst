// The paths the outer middleware answers without ever calling `updateSession`. Exempting a
// route also removes the cross-origin guard from it, so this list is the one place a state
// change can be reached from another origin. `middleware-exempt-paths.test.ts` checks it
// against every route handler under `src/app/api`; add a reason there before adding a path.
//
// Second consequence, and the reason `README.md` names these three families: `updateSession` is
// also where the self-hosted `DATALYST_PASSWORD` is compared, so an exempt path is reachable
// without the instance password. That is deliberate for the agent endpoints (an MCP client sends
// `Authorization: Bearer dl_...`, and one header cannot also carry Basic) and acceptable for the
// shipped template catalogue, but it must not grow to a path that returns something a person
// stored. If a new path here would serve tenant data, gate it instead of exempting it.

const PUBLIC_DISCOVERY_PATHS = new Set([
    '/agent.md',
    '/auth.md',
    '/api/openapi.json',
    '/docs/agent-api',
    // Machine-readable files AI crawlers read; a login redirect hides them.
    '/ai.txt',
    '/llms.txt',
    '/llms-full.txt',
]);

export function isMiddlewareExemptPath(pathname: string): boolean {
    if (pathname.startsWith('/.well-known/') || pathname.startsWith('/ai/')) return true;
    if (PUBLIC_DISCOVERY_PATHS.has(pathname)) return true;
    // Agent endpoints authenticate with API keys, not the session cookie, so the
    // login redirect must not apply to them.
    if (pathname.startsWith('/api/v1/') || pathname === '/api/mcp' || pathname.startsWith('/api/mcp/')) {
        return true;
    }
    // The widget log route authenticates with its own device key, so a missing session
    // cookie must not bounce it to /login. Only that one route: /api/widget/token is a
    // session route, and updateSession is what refreshes an expired access token, so
    // exempting the whole prefix would 401 a signed-in user with a stale cookie.
    if (pathname === '/api/widget/log') return true;
    // The retention route checks its own bearer secret; the cron has no session and would
    // be sent to /login.
    if (pathname === '/api/admin/retention' || pathname === '/api/admin/study-publication') return true;
    // The connected-app token exchange authenticates with a one-time code and a PKCE
    // verifier, never a session cookie. Bouncing it to /login would leave the app holding
    // a code it can never spend (`docs/CONNECTED-APPS.md`, step 2).
    if (pathname === '/api/connect/token') return true;
    // A monitor has no session. Behind the login gate this endpoint answers 307, so the
    // check that is supposed to notice an outage would report the login page as healthy.
    if (pathname === '/api/health') return true;
    return false;
}
