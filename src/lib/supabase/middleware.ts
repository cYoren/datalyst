import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { SELF_HOSTED } from '@/lib/self-hosted'
import { safeEqual } from '@/lib/constant-time'
import { rejectCrossOrigin } from '@/lib/require-same-origin'

if (SELF_HOSTED && !process.env.DATALYST_PASSWORD) {
    // One loud line at startup. Failing closed would lock an existing self-hoster out of
    // their own data, so the instance stays open and the operator is told, once per process.
    console.warn(
        '[datalyst] DATALYST_PASSWORD is not set: this self-hosted instance accepts anyone who can reach it. ' +
            'Set DATALYST_PASSWORD before exposing it beyond localhost.',
    );
}

const PUBLIC_FILE_PATHS = new Set([
    '/sitemap.xml',
    '/robots.txt',
    '/opengraph-image',
    '/twitter-image',
]);

// `atob` throws on a malformed credential. A bad header is an unauthenticated request, not a
// 500, so a client sending `Authorization: Basic !!!` gets the challenge instead of a crash.
function decodeBasicPassword(encoded: string): string | null {
    try {
        return atob(encoded).split(':').slice(1).join(':');
    } catch {
        return null;
    }
}

export async function updateSession(request: NextRequest) {
    // Before the auth gate, and before any route-specific handling: a state-changing
    // request from another origin is refused whatever the session looks like.
    const crossOrigin = rejectCrossOrigin(request);
    if (crossOrigin) return crossOrigin;
    const { pathname } = request.nextUrl;
    // Crawlers must read these without a session. Otherwise /sitemap.xml and
    // /robots.txt 307 to /login, and link previews never load the share image.
    if (PUBLIC_FILE_PATHS.has(pathname) || pathname.endsWith('/opengraph-image') || pathname.endsWith('/twitter-image')) {
        return NextResponse.next({ request });
    }
    // Proof verification is public and works even when auth credentials are unavailable.
    if (['/verify', '/api/verify'].includes(pathname) || pathname.startsWith('/studies/report/')) return NextResponse.next({ request });
    // A monitor has no session: behind the gate this answers 307 to /login, and an outage is
    // reported as a healthy login page.
    if (pathname === '/api/health') return NextResponse.next({ request });
    if (SELF_HOSTED) {
        // Single local user: skip login pages and the marketing homepage.
        const password = process.env.DATALYST_PASSWORD
        if (password) {
            // Optional HTTP Basic auth for servers reachable beyond localhost (any username).
            const [scheme, encoded] = (request.headers.get('authorization') ?? '').split(' ')
            const given = scheme === 'Basic' && encoded ? decodeBasicPassword(encoded) : null
            if (!safeEqual(given, password)) {
                return new NextResponse('Password required', {
                    status: 401,
                    headers: { 'WWW-Authenticate': 'Basic realm="Datalyst"' },
                })
            }
        }
        const path = request.nextUrl.pathname
        if (path === '/' || /^\/(login|register|reset-password)(\/|$)/.test(path)) {
            return NextResponse.redirect(new URL('/dashboard', request.url))
        }
        return NextResponse.next({ request })
    }
    const isE2EBypassEnabled = process.env.E2E_BYPASS_AUTH === '1' && request.headers.get('x-e2e-bypass-auth') === '1';
    if (isE2EBypassEnabled) {
        return NextResponse.next({ request });
    }

    let supabaseResponse = NextResponse.next({
        request,
    })

    const withCookieDefaults = (options: CookieOptions) => ({
        ...options,
        sameSite: options?.sameSite ?? 'lax',
        secure: process.env.NODE_ENV === 'production',
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
                    supabaseResponse = NextResponse.next({
                        request,
                    })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, {
                            ...withCookieDefaults(options),
                        })
                    )
                },
            },
        }
    )

    // IMPORTANT: Avoid writing any logic between createServerClient and
    // supabase.auth.getUser(). A simple mistake could make it very hard to debug
    // issues with users being randomly logged out.

    const {
        data: { user },
    } = await supabase.auth.getUser()

    const isAuthPage = request.nextUrl.pathname.startsWith('/login') ||
        request.nextUrl.pathname.startsWith('/register') ||
        request.nextUrl.pathname.startsWith('/reset-password')

    const isAuthCallback = request.nextUrl.pathname.startsWith('/auth')
    const publicDiscoveryPaths = [
        '/agent.md',
        '/auth.md',
        '/api/openapi.json',
        '/docs/agent-api',
    ]
    const publicPages = ['/', '/extension', '/privacy', '/terms', '/cookies', '/contact', '/manifest.json', '/site.webmanifest', '/sw.js', '/offline.html']
    // Condition pages are marketing content: they must be readable by search
    // engines and by someone deciding whether to install, so they stay outside
    // the session gate.
    const isPublicPage = publicPages.includes(request.nextUrl.pathname)
        || request.nextUrl.pathname === '/conditions'
        || request.nextUrl.pathname.startsWith('/conditions/')
        || /^\/(?:share|api\/og)\/[^/]+$/.test(request.nextUrl.pathname)
        // A shared timeline or result card carries its own token: the reader has no account
        // here, so these paths are reachable without a session and the page itself decides
        // what the token may read.
        || /^\/(?:share\/card|api\/og\/card)\/[^/]+$/.test(request.nextUrl.pathname)
        || /^\/share\/timeline\/[^/]+$/.test(request.nextUrl.pathname)
    const isPublicDiscoveryPage = request.nextUrl.pathname.startsWith('/.well-known/') ||
        publicDiscoveryPaths.includes(request.nextUrl.pathname)

    // Protected routes - redirect to login if not authenticated
    if (!user && !isAuthPage && !isAuthCallback && !isPublicPage && !isPublicDiscoveryPage) {
        const url = request.nextUrl.clone()
        url.pathname = '/login'
        // Keep where they were going, query string included: a connect link must come back to
        // the app that asked for it (`docs/CONNECTED-APPS.md`, step 2).
        url.search = ''
        url.searchParams.set('next', `${request.nextUrl.pathname}${request.nextUrl.search}`)
        return NextResponse.redirect(url)
    }

    // Redirect to dashboard if already logged in and trying to access auth pages
    // or the marketing homepage (the native shells open "/").
    if (user && (isAuthPage || request.nextUrl.pathname === '/')) {
        const url = request.nextUrl.clone()
        url.pathname = '/dashboard'
        return NextResponse.redirect(url)
    }

    return supabaseResponse
}
