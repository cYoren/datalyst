import { NextRequest, NextResponse } from "next/server";
import { updateSession } from '@/lib/supabase/middleware';
import { isMiddlewareExemptPath } from '@/lib/middleware-exempt-paths';
import { isLocale, LOCALE_COOKIE, LOCALE_HEADER } from '@/i18n/config';
import { resolveLocale } from '@/i18n/detect-locale';

const links = [
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</api/openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json;version=3.0"',
  '</docs/agent-api>; rel="service-doc"; type="text/html"',
  '</auth.md>; rel="describedby"; type="text/markdown"',
].join(", ");

function wantsMarkdown(request: NextRequest) {
  return request.headers
    .get("accept")
    ?.split(",")
    .some((value) => value.trim().split(";", 1)[0] === "text/markdown");
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Language is resolved before anything else. Country (Cloudflare's
  // `cf-ipcountry`, or the equivalent from another host) decides pt-BR for
  // Brazil and English everywhere else; the cookie keeps an explicit choice.
  // The header makes the first HTML response already correct, without waiting
  // for the browser to send a cookie back.
  const explicitLocale = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = resolveLocale({ cookie: explicitLocale, headers: request.headers });
  request.headers.set(LOCALE_HEADER, locale);

  const withLocale = (response: NextResponse) => {
    response.headers.set('x-datalyst-locale', locale);
    if (!isLocale(explicitLocale) && !request.nextUrl.pathname.startsWith('/api/')) {
      response.cookies.set(LOCALE_COOKIE, locale, {
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
        sameSite: 'lax',
        secure: request.nextUrl.protocol === 'https:',
      });
    }
    return response;
  };

  // Paths that authenticate somewhere other than the session cookie, plus public discovery
  // files. The list and its reasons live in `@/lib/middleware-exempt-paths`, where a test
  // checks it against every route handler: exempting a route also skips the cross-origin guard.
  if (isMiddlewareExemptPath(pathname)) {
    return withLocale(NextResponse.next({ request }));
  }

  const isHomepage = pathname === "/";
  const response = isHomepage && wantsMarkdown(request)
    ? NextResponse.rewrite(new URL("/agent.md", request.url))
    : await updateSession(request);

  if (isHomepage) {
    response.headers.set("Link", links);
    response.headers.set("Vary", "Accept, Accept-Language, Cookie");
  }

  return withLocale(response);
}

export const config = {
  matcher: [
    // sw.js and offline.html must stay outside the auth check. A redirect on the
    // service worker script is a hard registration/update failure per spec, which
    // would pin whatever worker a device already has installed.
    '/((?!_next/static|_next/image|favicon.ico|manifest.json|site.webmanifest|sw.js|offline.html|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
