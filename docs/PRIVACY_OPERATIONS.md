# Privacy Operations

Status: current

This document describes operational steps for LGPD/GDPR requests and data retention. Adjust dates, contacts, and timelines as needed.

## Data Subject Requests (DSAR)
- Intake: accept requests via `contato@datalyst.one` or in-app Settings.
- Verify identity: confirm account ownership before sharing data.
- Response window: aim for 30 days; document any extensions.
- Fulfillment tools:
  - Access/export: Settings > "Download data export" or `/api/user/export`.
  - Rectification: Settings > Profile edits.
  - Deletion: Settings > "Delete my account".
- Record: keep an internal log of request date, type, outcome, and completion date.

## Consent Management
- Health data consent is stored on the user profile with a timestamp.
- Do not enable health-related tracking features without explicit consent.

## Product analytics (PostHog)
- Anonymous usage events only: screen names, counts and small enums. Never a tracker name, a
  value, a note, an AI prompt or anything that identifies the account. The whole integration is
  `src/lib/posthog.ts`, with three off switches listed at the top of that file.
- Silent by build: self-hosted installs send nothing, and a native shell sends only when its own
  version is newer than `LIVE_STORE_VERSION` (bumped with each store release; see
  `native-version.json`). A website deploy therefore does not reach installed phone apps.
- The person's switch is Settings > Privacy and consent, stored on the device.
- The anonymous id is memory-only on the website (a new one each page load) and one id per
  install in the phone apps (`localStorage`, `datalyst:analytics-device`), never an account id.
- Project settings the policy text depends on: **Discard client IP data ON** (otherwise "IP
  addresses are not stored" in `src/app/privacy/page.tsx` would be false), session recording
  disabled, autocapture disabled, surveys disabled.

## Retention
- AppSessionLog: default 90 days.
- UserEvent: default 365 days.
- InsightsCache: default 30 days or until `expiresAt`.
- ApiKeyUsage (rate-limit counters), ApiKeyEvent (what a key did) and spent ConnectCode rows:
  365 days, the same window as UserEvent. Counters are 86k rows a day at 60/min, so this is a
  leak if it is skipped.
- A person's own trackers, check-ins and experiments: kept until they delete them. Nothing in
  the retention job touches them.

Service readiness — the uptime check, the restore drill, who is paged, the database tier and what
error reporting may contain — is in `SERVICE_OPERATIONS.md`.
- Purge job: `POST /api/admin/retention` with `Authorization: Bearer $RETENTION_TASK_SECRET` on a schedule.
  The route accepts the secret only as that header and only on `POST`; any other method answers 405.
  - Cloudflare is the only scheduler: `wrangler.jsonc` schedules a daily cron at 03:00 UTC and
    `cloudflare-worker.ts` sends the `POST` with `RETENTION_TASK_SECRET`. Vercel cron cannot attach a
    header, so `vercel.json` declares none; do not add one back.
  - Configure `RETENTION_SESSION_LOG_DAYS`, `RETENTION_USER_EVENT_DAYS`, and `RETENTION_INSIGHTS_DAYS` as needed.

## Security and Incident Response
- Rotate secrets and service-role keys if compromised.
- Notify affected users and regulators within legal timelines if a breach occurs.
