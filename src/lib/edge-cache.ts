import { LOCALE_COOKIE } from "../i18n/config";
import { resolveLocale } from "../i18n/detect-locale";

// Prerendered / static public pages. Everything else (and anyone with a session) goes straight to the app.
const PUBLIC_PAGES = new Set([
  "/",
  "/privacy",
  "/terms",
  "/cookies",
  "/contact",
  "/login",
  "/register",
  "/conditions",
  "/docs/agent-api",
  "/extension",
]);

function isPublicPage(pathname: string): boolean {
  return PUBLIC_PAGES.has(pathname) || pathname.startsWith("/conditions/");
}

function readCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq > 0 && trimmed.slice(0, eq).trim() === name) {
      const raw = trimmed.slice(eq + 1).trim();
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  return null;
}

export function edgeCacheable(request: Request): boolean {
  const { pathname, searchParams } = new URL(request.url);
  const h = request.headers;
  return request.method === "GET"
    && isPublicPage(pathname)
    && !searchParams.has("_rsc")
    && !h.has("rsc")
    && !h.has("next-router-state-tree")
    && !h.has("authorization")
    // Logged-in users get redirected from these pages by the middleware.
    && !/(^|;\s*)sb-/.test(h.get("cookie") ?? "")
    // "/" answers text/markdown with agent.md.
    && !(h.get("accept") ?? "").includes("text/markdown");
}

// Keyed by Worker version and resolved locale: a deploy can never serve HTML pointing at chunks
// from the old build, and Brazilian Portuguese / English visitors never share a cached HTML slot.
export function edgeCacheKey(request: Request, version: string): Request {
  const { origin, pathname } = new URL(request.url);
  const explicitLocale = readCookie(request.headers.get("cookie"), LOCALE_COOKIE);
  const locale = resolveLocale({ cookie: explicitLocale, headers: request.headers });
  return new Request(
    `${origin}${pathname}?edge-version=${encodeURIComponent(version)}&edge-locale=${encodeURIComponent(locale)}`,
  );
}
