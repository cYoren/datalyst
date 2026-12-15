import { NextResponse, type NextRequest } from 'next/server';

/**
 * Cross-origin guard for every state-changing request.
 *
 * The app's browser credentials — the Supabase cookies in cloud mode and, above all,
 * the HTTP Basic credential in self-hosted mode — are attached by the browser to any
 * request for this origin, including one a page on another origin makes. Origin is
 * the only signal a browser cannot forge, so an unsafe method is accepted only when
 * it comes from this app.
 *
 * Allowed:
 *   - `GET`, `HEAD`, `OPTIONS`: no state is changed.
 *   - no `Origin` header: a non-browser client (curl, a scheduler, the retention cron,
 *     a server-to-server caller). Such a client already needs the credential, and a
 *     browser always sends `Origin` on an unsafe method.
 *   - the app's own origin (`NEXT_PUBLIC_APP_URL`, or the origin the request reached).
 *   - the Capacitor shells, which load the deployed site inside `capacitor://localhost`
 *     / `ionic://localhost`.
 *
 * Everything else is refused before authentication, so a route cannot be reached by
 * adding one.
 */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** The native app shells post from these origins; they are this app, not a web page. */
const NATIVE_ORIGINS = new Set(['capacitor://localhost', 'ionic://localhost']);

/** `NEXT_PUBLIC_APP_URL` as an origin, or null when unset or unusable. */
function configuredOrigin(): string | null {
    const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
    if (!raw) return null;
    try {
        return new URL(raw.includes('://') ? raw : `https://${raw}`).origin;
    } catch {
        return null;
    }
}

export function rejectCrossOrigin(request: NextRequest): NextResponse | null {
    if (SAFE_METHODS.has(request.method)) return null;

    const origin = request.headers.get('origin');
    // No header: a non-browser client. It cannot be made to act on a credential the
    // browser holds, and it already has to present its own key, secret or token.
    if (!origin) return null;
    if (NATIVE_ORIGINS.has(origin)) return null;

    const configured = configuredOrigin();
    if (configured && origin === configured) return null;
    // Self-hosted installs never set NEXT_PUBLIC_APP_URL, and a reverse proxy is free to
    // serve the app on any host, so the origin the request reached counts as this app too.
    try {
        if (origin === new URL(request.url).origin) return null;
    } catch {
        /* an unparsable request URL falls through to the refusal below */
    }

    return NextResponse.json({ error: 'cross_origin_rejected' }, { status: 403 });
}
