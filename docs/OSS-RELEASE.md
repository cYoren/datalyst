# Open-source snapshot and the proprietary layer

Status: current (2026-12-15). This doc is exported to the public snapshot. It records what the
public repository contains, what stays private, how the snapshot is produced, how contributions
work, and what is still missing before the open-source Android build can go to F-Droid.

## The split

| Layer | Licence | Where it lives | Contents |
| --- | --- | --- | --- |
| Record spec and verifier | MIT | public (`verifier/`) | Study record, commitment and allocation spec; independent verifier and test vectors |
| Consumer app and participant path | AGPL-3.0 | public (this snapshot) | Check-ins, trackers, stats, Lab and N-of-1 experiments, medications, labs, timeline sharing, AI (bring your own key), health import, MCP/API, v1 studies, protocol v2 schema, joining, consent, withdrawal, allocation, audit log writer, self-hosted Docker build |
| Research hosting (Datalyst Cloud) | Proprietary | private (`src/cloud/research/`, `src/app/api/admin/study-publication/`, `docs/study-publication-runbook.md`) | Researcher setup, lifecycle and approvals, publication engine and signer, report and disclosure control, reviewer export, OSF and Zenodo connectors |
| Store clients and operations | Proprietary | private (`clients/`, `tasks/`, `.github/`, `.claude/`, `README.md`, `PRODUCTION.md`, `README.public.md`) | Browser extension, Apple Watch work, store release tooling, internal plans, agent settings and handoffs |

The technical design is in [`studies-design.md`](studies-design.md) ("Open and paid layers").

**Money:** the consumer app is free everywhere — Datalyst Cloud, the store apps and the
self-hosted build all get the same consumer product, with no tracker or history cap and no
parallel-experiment limit. The paid product is **research hosting for research teams**, priced
with the first research partners; nothing is billed yet. The consumer Plus plan, the
`User.plan` gates and the RevenueCat packages configured on 2026-12-04 were retired on
2026-12-15 (`PRODUCT.md` → Money, `docs/OPEN-DECISIONS.md`).

## What the snapshot keeps out

`.gitattributes` marks these `export-ignore`, so `git archive` never includes them:

- `clients/`, `src/cloud/`, `src/app/api/admin/study-publication/`, `docs/study-publication-runbook.md`
- `tasks/`, `.github/`, `.claude/`, `.gitattributes`
- `README.md`, `PRODUCTION.md`, `README.public.md` (the private READMEs and the public README source)
- `scripts/export-public-snapshot.mjs` (the export tool itself)

The export script refuses to finish if any of these paths appear in the archive or a required
file is missing.

`@cloud/research` resolves to `src/cloud/research/index.ts` in the private tree and to
`src/cloud-stubs/research.ts` in the snapshot. The stub answers "Research hosting runs on
Datalyst Cloud" (HTTP 501 for the v2 endpoints) and exposes `canHostStudy() === false`; the rest
of the app — including v1 participant studies — works.

## Retired public-only commits

Between the 2026-11-15 snapshot and 2026-12-15, two commits were made directly to the public
repository and never reached the private tree:

- `fe1c040` (2026-12-03) "redesign Data experience" — added a second medications API and Prisma
  models (`Medication.name`, `genericName`, `rxCui`, `halfLifeHours`, migration
  `20261203000000_medications`). The private tree has its own, newer medication system (MT1–MT6:
  `Medication.substance`, schedules, supply, doses, labs, timeline, migrations starting
  `20261202010000_medication_records`). The two models are incompatible. The snapshot replaces
  the public one.
- `a23daec` (2026-12-04) "fix: complete RevenueCat v2 entitlement lookup" — a server-side
  RevenueCat check that caps free accounts at 10 trackers. Rejected in
  `docs/OPEN-DECISIONS.md` (the free tier has no tracker cap) and retired with the consumer Plus
  plan on 2026-12-15. The consumer app is free; research hosting is the paid product.
- `528a4fc` (2026-12-09) "remove GitHub CI" — matches the private tree's own CI removal.

**Self-hosted volumes created from the diverged public `main`:** export your data first. The
snapshot's `Medication` schema differs from the one pushed to public `main` between 2026-12-03 and
2026-12-15, so `prisma db push` on such a volume needs a reset (`docker compose down -v`) or a
hand migration.

## Exporting and publishing

The export tool lives in the private tree: `scripts/export-public-snapshot.mjs` (Node; needs
`git`, `tar`, `rsync` and `gitleaks`, plus `npm`/`npx` for `--build`/`--test`). It is never edited
directly in public.

```bash
# 1. Dry run into a directory: archive, README, boundary checks, gitleaks, install, build, tests
node scripts/export-public-snapshot.mjs --ref origin/main --out ../datalyst-snapshot --build --test

# 2. Smoke the exported tree (optional but recorded in the PR)
cd ../datalyst-snapshot && docker compose up -d --build   # /api/health 200

# 3. Publish: fresh export from the same ref, verified, synced over a clone of cYoren/datalyst
#    and committed. --publish refuses to run without --build --test.
node scripts/export-public-snapshot.mjs --ref origin/main --build --test --publish
```

What the script does, in order:

1. `git archive --format=tar <ref>` into a clean directory.
2. Writes `README.md` from `README.public.md` at that ref (README.md is not in the archive).
3. Fails if any export-ignored path is present (forbidden-path check) or if a required file is
   missing.
4. Runs `gitleaks detect --no-git --redact -v .` on the exported directory. `.gitleaks.toml` keeps
   the default rules and allowlists only values public by design (Cloudflare analytics site token,
   PostHog project key, placeholder API keys like `sk_your_key`/`sk_invalid`), each with its reason.
5. With `--build`: `npm ci --ignore-scripts`, `prisma generate`, `NEXT_PUBLIC_DATALYST_SELF_HOSTED=1 next build`.
6. With `--test`: `npx vitest run`. The tests that depend on private-only files are conditional
   on `src/cloud/research/index.ts`: in the snapshot the study routes boundary test expects the
   self-host stub's 501, and the middleware exemption test skips the proprietary
   `/api/admin/study-publication` entry; in the private tree they stay strict (503 and required).
7. With `--publish` (requires `--build --test`): clones the public repository, rsyncs the export
   over it (deleting files not in the snapshot, ignoring build artifacts and local env files but
   keeping tracked `.env.example`/`.env.*.example`), creates one commit
   `Snapshot: <date> from private <sha>` on top of the public `main`, and pushes. It does not
   force-push; if the tree is already identical it does nothing.

Snapshot rules:

- The private tree is the source of truth. **Never edit `cYoren/datalyst` for a fix**: land it in
  private, then export.
- Public PRs are mirrored into private (same change) before the next export, so the snapshot
  carries them back. A PR merged in public that is not mirrored is lost on the next export.
- `README.public.md` is the public README. If a public PR changes the README, update
  `README.public.md` with the same text before the next export.
- After the export, run the local gates in the private tree as usual (AGENTS.md): `npm ci`,
  `npm run test`, `npm run typecheck`, `npm run lint`, `npm run check:boundaries`,
  `npm run test:boundaries`, `npm run check:dead-code`, `npm run check:migrations`, `npm run build`.
- There is no GitHub CI by owner policy (2026-12-09). The snapshot script's `--build --test` is the
  verification; put its result in the PR or commit message.

## Contributor model

For now the project is maintained as **public PRs + mirrored snapshots**:

- Public repo: issues and pull requests are welcome for the AGPL consumer app and participant
  path. `CONTRIBUTING.md` has the checks and the contribution licence grant.
- Accepted PRs are mirrored by the maintainer into the private tree; the next snapshot
  republishes them. Contributors are credited in the PR and commit message.
- The snapshot commit is a single tree replacement, so a merge commit made in public does not
  survive as history; this is expected.
- If the community grows, the alternative is to make the public repo the upstream for the
  consumer app and have the private repo merge from it with research hosting as an overlay. That
  is a larger workflow change and is not decided yet.

## Android and F-Droid (later)

The OSS version is intended to be published on F-Droid and similar free-software stores. The
public snapshot already carries the AGPL licence, `android/`, `ios/`, `www/`, `Dockerfile` and
`docker-compose.yml`, but the current native shell is the store build and is **not** F-Droid-ready:

- `capacitor.config.ts` loads `https://www.datalyst.one/dashboard` and allows navigation only on
  `datalyst.one` / `www.datalyst.one`. An F-Droid build should load a bundled or self-hosted server
  by default and let the user set their server URL (cleartext only for local/LAN self-hosting).
- The Android build applies `com.google.gms.google-services` when a `google-services.json` exists
  (push notifications) and ships store signing/Fastlane/release assets. The F-Droid flavor must
  build without proprietary Play services or Google config files; audit plugins
  (`@capgo/capacitor-health` uses AndroidX Health Connect, confirm no Play Services dependency at
  build time) and remove or make optional anything the F-Droid build does not need.
- Analytics: PostHog and Cloudflare analytics are disabled in self-hosted mode; keep them off by
  default in the OSS build and document any optional opt-in. Sentry is server-side only.
- Add reproducible-build documentation (Node/Docker image, Gradle wrapper, signing) and the
  Fastlane metadata for F-Droid's `fastlane/metadata/android` layout.
- The F-Droid listing needs the app to be useful without a proprietary service: the self-hosted
  web app bundled or a configurable server URL is the main work; decide the approach before
  submitting.
