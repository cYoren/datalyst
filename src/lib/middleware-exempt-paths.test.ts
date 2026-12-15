// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isMiddlewareExemptPath } from './middleware-exempt-paths';

/**
 * The public AGPL snapshot exports out the proprietary study-publication route
 * (`docs/OSS-RELEASE.md`). In the private tree the entry and its README doc must exist; in the
 * snapshot they are absent by design, so only those two checks are skipped there.
 */
const HAS_PRIVATE_RESEARCH = existsSync(join(process.cwd(), 'src/cloud/research/index.ts'));
const PRIVATE_ONLY_UNSAFE_PATHS = new Set(['/api/admin/study-publication']);
const PRIVATE_ONLY_BYPASS_DOCS = new Set(['/api/admin/study-publication']);

/**
 * `src/proxy.ts` skips `updateSession` for a list of paths, and skipping it also skips the
 * cross-origin guard and the self-hosted password. Adding one path to that list is the most likely
 * future mistake, and no route test would notice, because the handler is never reached through the
 * middleware.
 *
 * So this test reads every route handler under `src/app` — not only `src/app/api`, because
 * `/.well-known/` and `/ai/` are exempt prefixes too — and requires a route that is exempt to be
 * named below with the reason it needs neither a session cookie nor a Basic credential and stores
 * nothing a person wrote. A path that is not exempt and exports an unsafe method is guarded.
 */

const APP_ROOT = join(process.cwd(), 'src/app');
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ALL_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

function routeFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return routeFiles(path);
        return /^route\.tsx?$/.test(entry.name) ? [path] : [];
    });
}

function urlPath(file: string): string {
    const segments = relative(APP_ROOT, file)
        .replaceAll(sep, '/')
        .replace(/\/?route\.tsx?$/, '')
        .split('/')
        .filter(Boolean)
        // Any concrete value matches a dynamic segment; the guard is about the literal path.
        .map((segment) => (/^\[.+\]$/.test(segment) ? 'sample' : segment));
    return `/${segments.join('/')}`;
}

/** Exempt paths that may still accept unsafe methods, each with the reason it is safe. */
const EXEMPT_UNSAFE_PATHS = new Map<string, string>([
    ['/api/admin/retention', 'the Cloudflare cron sends only a bearer secret, and only on POST'],
    ['/api/admin/study-publication', 'the Cloudflare cron authenticates with its bearer secret and only accepts POST'],
    ['/api/connect/token', 'a one-time connect code plus a PKCE verifier, never a session cookie'],
    ['/api/mcp', 'the API key travels only in the Authorization header'],
    ['/api/mcp/sample', 'the retired `[key]` path is refused before any work and reads nothing'],
    ['/api/widget/log', 'the widget device key travels only in the Authorization header'],
]);

const EXEMPT_UNSAFE_PREFIXES = [
    { prefix: '/api/v1/', reason: 'agent and app endpoints take the API key only in a header' },
];

const allowed = (path: string) =>
    EXEMPT_UNSAFE_PATHS.has(path) ||
    EXEMPT_UNSAFE_PREFIXES.some(({ prefix }) => path.startsWith(prefix));

function methodsOf(file: string): string[] {
    const source = readFileSync(file, 'utf8');
    return ALL_METHODS.filter((method) =>
        new RegExp(`export\\s+(?:async\\s+)?(?:function\\s+|const\\s+|let\\s+|var\\s+)?${method}\\b`).test(source)
    );
}

const allRoutes = routeFiles(APP_ROOT).map((file) => ({ file, path: urlPath(file), methods: methodsOf(file) }));
const unsafeRoutes = allRoutes.filter((route) => route.methods.some((method) => UNSAFE_METHODS.has(method)));
const exemptRoutes = allRoutes.filter((route) => isMiddlewareExemptPath(route.path));

/**
 * Exempt paths that answer a GET, so each one is also readable without the self-hosted password.
 * The unsafe-method test above cannot see these: a read route that returns the operator's own
 * trackers and entries exports only GET, and exempting it would leave every test green. Adding a
 * path here is therefore a deliberate statement that the response holds nothing a person stored,
 * or that the route authenticates itself.
 *
 * Enumerated one path at a time, even inside an exempt prefix: a new `/ai/whatever` route must be
 * argued for here, not inherit a family's reason.
 */
const EXEMPT_READ_PATHS = new Map<string, string>([
    ['/.well-known/agent-skills/index.json', 'the published catalogue of the shipped skills'],
    ['/.well-known/ai.txt', 'a static pointer file for AI crawlers'],
    ['/.well-known/api-catalog', 'the published API catalogue'],
    ['/.well-known/openapi.json', 'the published API description'],
    ['/ai.txt', 'a static pointer file for AI crawlers'],
    ['/ai/faq.json', 'a static answer file generated from the shipped documentation'],
    ['/ai/service.json', 'a static description of the service, generated with the build'],
    ['/ai/summary.json', 'a static summary of the shipped documentation'],
    ['/agent.md', 'the published agent guide'],
    ['/auth.md', 'the published authentication guide'],
    ['/llms.txt', 'a static pointer file for language models'],
    ['/llms-full.txt', 'the same pointer file, with the full text'],
    ['/api/health', 'a liveness probe: its own status, version and time, never a stored record'],
    ['/api/openapi.json', 'the published API description'],
    ['/api/v1/protocols', 'the shipped template catalogue, filtered to isPublic'],
    ['/api/v1/agent/results/sample', 'answers only for the agent API key in the request'],
    ['/api/v1/app/me', 'answers only for the app API key in the request, and names that account'],
    ['/api/v1/app/values', 'scoped to the app account the API key in the request names'],
    ['/api/mcp', 'the API key travels in the Authorization header; a GET answers 405'],
    ['/api/mcp/sample', 'the retired path key is refused before any work and reads nothing'],
    ['/api/widget/log', 'the widget device key travels in the Authorization header'],
]);

describe('the middleware exemption list', () => {
    it('finds the state-changing routes, so an empty scan cannot pass', () => {
        expect(unsafeRoutes.length).toBeGreaterThan(20);
        expect(unsafeRoutes.map((route) => route.path)).toContain('/api/habits');
    });

    it('scans the whole app, not only /api, so an exempt prefix cannot hide a route', () => {
        const paths = allRoutes.map((route) => route.path);
        expect(paths).toContain('/ai/summary.json');
        expect(paths.some((path) => path.startsWith('/.well-known/'))).toBe(true);
        expect(paths).toContain('/api/og/sample');
    });

    it('exempts a state-changing route only when it is allowed with a reason', () => {
        const unguarded = unsafeRoutes
            .filter((route) => isMiddlewareExemptPath(route.path) && !allowed(route.path))
            .map((route) => `${route.path} (${route.methods.join(', ')})`);
        expect(unguarded).toEqual([]);
    });

    it('keeps every allowlist entry in use, so a stale entry cannot hide a new exemption', () => {
        const matched = unsafeRoutes.filter((route) => isMiddlewareExemptPath(route.path));
        for (const path of EXEMPT_UNSAFE_PATHS.keys()) {
            if (!HAS_PRIVATE_RESEARCH && PRIVATE_ONLY_UNSAFE_PATHS.has(path)) continue;
            expect(matched.map((route) => route.path), path).toContain(path);
        }
        for (const { prefix } of EXEMPT_UNSAFE_PREFIXES) {
            expect(matched.some((route) => route.path.startsWith(prefix)), prefix).toBe(true);
        }
    });

    it('keeps the representative write and delete routes guarded', () => {
        for (const path of ['/api/habits', '/api/user/import', '/api/entries/sample', '/api/habits/sample']) {
            expect(isMiddlewareExemptPath(path), path).toBe(false);
        }
    });

    it('exempts a read only when it is public by design or authenticates itself', () => {
        const unexplained = exemptRoutes
            .filter((route) => route.methods.includes('GET') && !EXEMPT_READ_PATHS.has(route.path))
            .map((route) => route.path);
        expect(unexplained).toEqual([]);
    });

    it('keeps every read reason in use, so a stale entry cannot hide a new exemption', () => {
        const readable = exemptRoutes.filter((route) => route.methods.includes('GET')).map((route) => route.path);
        for (const path of EXEMPT_READ_PATHS.keys()) {
            expect(readable, path).toContain(path);
        }
    });

    /**
     * An exempt path is also reachable without the self-hosted password, because that comparison
     * lives in `updateSession`. The README promises the password covers the app, so it has to name
     * the exceptions; this test keeps the two in step and stops the list drifting into silence.
     */
    it('documents the paths that bypass the self-hosted password', () => {
        const readme = readFileSync(join(process.cwd(), 'README.md'), 'utf8');
        for (const path of [
            '/api/mcp',
            '/api/v1/*',
            '/.well-known',
            '/ai/*',
            '/api/v1/protocols',
            '/api/health',
            '/api/connect/token',
            '/api/widget/log',
            '/api/admin/retention',
        ]) {
            expect(readme, path).toContain(path);
        }
        for (const path of PRIVATE_ONLY_BYPASS_DOCS) {
            if (HAS_PRIVATE_RESEARCH) expect(readme, path).toContain(path);
        }
        expect(isMiddlewareExemptPath('/api/v1/protocols')).toBe(true);
        expect(isMiddlewareExemptPath('/api/user/export')).toBe(false);
    });
});
