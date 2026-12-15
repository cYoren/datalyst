# Cloudflare Workers deployment

Status: current

Worker `datalyst-web` (OpenNext), Hyperdrive `datalyst-db` with query caching off, R2 `datalyst-next-cache`. Deploy with `npm run deploy:cloudflare`; build env comes from `~/.config/cf-sites/datalyst.env`.

The deploy script inlines the commit into the build (`NEXT_PUBLIC_APP_VERSION`, defaulting to
`git rev-parse --short HEAD`), so `/api/health` answers **which build is live** — the one thing a
rollback needs and the one thing a monitor cannot otherwise tell you. `wrangler deploy` also exposes
a version id through the `CF_VERSION_METADATA` binding, which the endpoint falls back to; a tag of
`""` counts as absent, because `wrangler deploy` without `--tag` reports exactly that.

- `src/lib/prisma.ts` opens one Prisma client per request over Hyperdrive on Workers. Everywhere else (Docker, Vercel, tests) it uses the normal client.
- The retention cron lives in `cloudflare-worker.ts`.
- Worker secrets: `SUPABASE_SERVICE_ROLE_KEY` (account deletion), `DEEPSEEK_API_KEY`, `RETENTION_*`.
- **Merging does not deploy.** This is the one thing about Datalyst that is not like the MedHub sites: `main` can be ahead of production until someone runs `npm run deploy:cloudflare`. After a merge that changes server code, deploy and then check `/api/health` reports the new commit — it answers `{"version":"<short sha>"}` once the deploy script has run, and that is the only cheap proof that production is the tree you merged.
- First switch: `scripts/cutover-cloudflare.sh`.
- Rollback: remove the two Worker routes. DNS still points at Vercel, which stays deployed as the fallback.
