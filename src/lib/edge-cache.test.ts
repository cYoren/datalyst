import { describe, expect, it } from "vitest";
import { edgeCacheable, edgeCacheKey } from "./edge-cache";

const req = (path: string, headers: Record<string, string> = {}, method = "GET") =>
  new Request(`https://www.datalyst.one${path}`, { method, headers });

describe("edgeCacheable", () => {
  it("caches anonymous public pages including condition guides and static docs", () => {
    expect(edgeCacheable(req("/"))).toBe(true);
    expect(edgeCacheable(req("/login", { cookie: "theme=dark" }))).toBe(true);
    expect(edgeCacheable(req("/conditions"))).toBe(true);
    expect(edgeCacheable(req("/conditions/migraine"))).toBe(true);
    expect(edgeCacheable(req("/docs/agent-api"))).toBe(true);
    expect(edgeCacheable(req("/extension"))).toBe(true);
  });

  it("never caches a request with a session", () => {
    expect(edgeCacheable(req("/", { cookie: "sb-abc-auth-token=x" }))).toBe(false);
    expect(edgeCacheable(req("/login", { cookie: "theme=dark; sb-abc-auth-token=x" }))).toBe(false);
    expect(edgeCacheable(req("/", { authorization: "Bearer x" }))).toBe(false);
  });

  it("skips app routes, study reports, RSC, markdown and non-GET", () => {
    expect(edgeCacheable(req("/dashboard"))).toBe(false);
    expect(edgeCacheable(req("/studies/report/0xabc"))).toBe(false);
    expect(edgeCacheable(req("/api/v1/protocols"))).toBe(false);
    expect(edgeCacheable(req("/", { rsc: "1" }))).toBe(false);
    expect(edgeCacheable(req("/?_rsc=abc"))).toBe(false);
    expect(edgeCacheable(req("/", { accept: "text/markdown" }))).toBe(false);
    expect(edgeCacheable(req("/", {}, "POST"))).toBe(false);
  });
});

describe("edgeCacheKey", () => {
  it("changes with the version and ignores tracking params", () => {
    expect(edgeCacheKey(req("/?utm=x"), "v1").url).toBe(edgeCacheKey(req("/"), "v1").url);
    expect(edgeCacheKey(req("/"), "v1").url).not.toBe(edgeCacheKey(req("/"), "v2").url);
  });

  it("isolates cached HTML by resolved locale", () => {
    const enKey = edgeCacheKey(req("/", { "cf-ipcountry": "US" }), "v1").url;
    const ptBrGeoKey = edgeCacheKey(req("/", { "cf-ipcountry": "BR" }), "v1").url;
    const ptBrCookieKey = edgeCacheKey(req("/", { "cf-ipcountry": "US", cookie: "datalyst_locale=pt-BR" }), "v1").url;
    expect(enKey).not.toBe(ptBrGeoKey);
    expect(ptBrCookieKey).toBe(ptBrGeoKey);
  });
});
