# Datalyst

**A free, open-source symptom, habit and medication tracker that shows what affects your health.**

Website: [datalyst.one](https://www.datalyst.one) · Web, iPhone and Android · Published by MedHub · License: AGPL-3.0

Datalyst is a symptom and habit tracker. Log a migraine, a night of sleep, a coffee, a mood, a walk.
After a couple of weeks it shows which habits line up with how you feel (coffee and sleep, a walk and
head pain, steps and mood) and lets you test one change at a time. A pattern is not proof of cause.

- **Who it is for:** people with chronic or recurring symptoms (migraine, IBS, POTS, fatigue, menopause
  symptoms) who want a record for their doctor, and anyone who wants to test whether a change, such as a
  supplement or a bedtime, makes a difference for them.
- **Is it free?** Yes. The hosted app at [datalyst.one](https://www.datalyst.one) is free, with nothing to buy
  ([pricing](https://www.datalyst.one/pricing)), and this code is free to run yourself.
- **Self-host:** `git clone https://github.com/cYoren/datalyst.git && cd datalyst && docker compose up -d`,
  then open http://localhost:3000. Details below.

- **Any tracker you want.** Numbers, 0 to 10 scales, yes/no, categories. Ready-made trackers and packs
  (migraine triggers, gut, pain flares, cycle, sleep, focus, spending, relationships, life balance).
- **Correlations with their caveats.** Each correlation shows its sample size, autocorrelation checks and data-quality warnings.
- **N-of-1 experiments.** Randomized A/B schedules, washout periods, carryover and period tests, power analysis.
- **Your data, your way.** Full JSON/CSV export and one-click import between any two Datalyst servers.
- **Hosted pilot studies.** Preregister a protocol with a frozen hash, recruit through a consent link, collect daily outcomes, and read a pseudonymous evidence packet with a meta-analysis and a codebook. What is still missing to make hosting easy: [docs/studies-roadmap.md](docs/studies-roadmap.md).
- **Agent-ready.** REST API and an MCP server with scoped API keys, so your AI assistant can log and read data, draft a study and read its evidence. Keys, scopes and tools: [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Run it yourself (2 minutes)

You need [Docker](https://docs.docker.com/get-docker/).

```bash
git clone https://github.com/cYoren/datalyst.git
cd datalyst
docker compose up -d
```

Open http://localhost:3000. That's it: one local user, no sign-up, data in your own Postgres volume.

Reachable from other devices? Set a password first:

```bash
DATALYST_PASSWORD=choose-something-long docker compose up -d
```

The password covers the app and your data. These stay reachable without it, and each has a reason:

- `/api/mcp` and `/api/v1/*`: an agent client sends its API key instead, and a single
  `Authorization` header cannot also carry the password. Those routes answer only for the account
  the key names; `/api/v1/protocols` sits in there and serves only the shipped template catalogue,
  filtered to the public ones.
- `/.well-known`, `/ai/*` and the discovery documents (`/agent.md`, `/api/openapi.json`, and the
  rest): static files that exist to be read by machines.
- Four routes that authenticate themselves: `/api/health` reports only its own status, version and
  time, `/api/connect/token` takes a one-time code plus a PKCE verifier, `/api/widget/log` reads a
  device key from a header, and `/api/admin/retention` takes a bearer secret and only answers POST
  requests.

None of them returns a protocol, entry or record without the credential that owns it: the catalogue
is the shipped one, and the agent routes answer for the key in the request.

Optional AI explanations, with **any LLM**:

```bash
AI_MODEL=gpt-5-mini AI_API_KEY=sk-... docker compose up -d                                    # OpenAI
AI_MODEL=claude-haiku-4-5 AI_PROVIDER=anthropic AI_API_KEY=sk-ant-... docker compose up -d   # Claude
AI_MODEL=llama3.2 AI_BASE_URL=http://host.docker.internal:11434/v1 docker compose up -d       # Ollama, fully local
```

Any OpenAI-compatible API works through `AI_BASE_URL` (OpenRouter, Groq, Mistral, Gemini, DeepSeek, LM Studio). See `.env.example`.

Update: `git pull && docker compose up -d --build`. Your data volume (`datalyst-data`) is kept.

## Don't want to run a server?

[**Datalyst Cloud**](https://www.datalyst.one) is the same app, hosted, with the parts a home server can't do:
iPhone and Android apps with widgets and reminders, Apple Health and Health Connect import, AI insights with
no key, and automatic backups. It is free. Move your data over any time from Settings → Export and import.

## Develop

```bash
npm ci
cp .env.example .env            # self-hosted mode, local Postgres
docker compose up -d db         # or any Postgres 15+
npx prisma db push
npm run dev
```

Tests: `npm test` · Types: `npx tsc --noEmit` · Lint: `npm run lint`

Stack: Next.js 16, React 19, TypeScript, Prisma, PostgreSQL, Tailwind 4, Recharts. The phone apps are
Capacitor shells in `ios/` and `android/`.

## Documentation

- [`PRODUCT.md`](PRODUCT.md): what Datalyst is, who it is for, and how work is chosen.
- [`ROADMAP.md`](ROADMAP.md): what is being built, in order.
- [`docs/CONNECTED-APPS.md`](docs/CONNECTED-APPS.md): how another app will connect (specified, not built).
- [`docs/researcher-studies.md`](docs/researcher-studies.md): what the hosted-study feature does today, and its data boundary.
- [`docs/studies-roadmap.md`](docs/studies-roadmap.md): the three gaps between shipped and easy to host.
- [`docs/INTEGRATIONS.md`](docs/INTEGRATIONS.md): API keys, scopes, MCP tools, rate limits, the two enrolment paths.
- [`docs/VERIFIABLE_RESEARCH.md`](docs/VERIFIABLE_RESEARCH.md): EAS attestations for experiments and studies.
- [`docs/MIGRATION_BASELINE.md`](docs/MIGRATION_BASELINE.md): how to baseline a PostgreSQL database before `prisma migrate deploy`.

## How the two modes work

One codebase. `NEXT_PUBLIC_DATALYST_SELF_HOSTED=1` (set in the Docker image) swaps Supabase auth for a single
local user (`src/lib/self-hosted.ts`). Without it, the app runs as Datalyst Cloud with Supabase auth.

A self-hosted install sends nothing to us: no analytics beacon unless you set your own
`NEXT_PUBLIC_CF_ANALYTICS_TOKEN` (`src/components/analytics/CloudflareAnalytics.tsx`).

## License

[AGPL-3.0](LICENSE). Use it, change it, self-host it. If you run a modified version as a service for others,
share your changes under the same license.

## Licence and name

AGPL-3.0, see [LICENSE](LICENSE). A hosted or modified copy has to publish its source to the people
who use it. The hosted consumer app is free like this self-hosted build; the paid layer is
research hosting for research teams, whose server-side workspace is proprietary and not part of
this repository (the record spec and verifier in [`verifier/`](verifier/) are MIT).

The name, the logo and the site are not part of the grant: a fork ships under its own name.

## Open source and the hosted layer

This repository is the public snapshot of the Datalyst consumer app and the participant side of
studies: check-ins, trackers, statistics, Lab and N-of-1 experiments, medications, labs, timeline
sharing, AI with your own key, health import, the REST API and MCP server, v1 pilot studies, and
joining, consenting to and withdrawing from studies. The consumer app is free everywhere; there
is no tracker limit and no paid consumer plan.

The researcher-side hosting workspace (study setup and approvals, the publication signer, report
and disclosure control, reviewer export, registry connectors) runs on Datalyst Cloud and stays
proprietary. What is meant to be independently checkable is open: the record spec, the verifier
and its test vectors are MIT. [`docs/OSS-RELEASE.md`](docs/OSS-RELEASE.md) lists what is in the
snapshot, what stays out, and how it is exported.

## Contributing

Issues and pull requests are welcome; see [`CONTRIBUTING.md`](CONTRIBUTING.md). Pull requests are
mirrored into the maintainer's tree and republished in the next snapshot. There is no automated
CI: run `npm test`, `npx tsc --noEmit` and `npm run lint` locally before pushing.

Android: the free-software build is the `fdroid` product flavor
(`cd android && ./gradlew assembleFdroidRelease`). It has no Google Play services and no tracking.
Install it and use the free Datalyst Cloud straight away; if you prefer your own server, open
Settings → Server → Use my own server and enter its address (https, or http on a LAN). F-Droid
metadata and build instructions are in [`docs/FDROID.md`](docs/FDROID.md). The Play flavor keeps
loading the hosted site.