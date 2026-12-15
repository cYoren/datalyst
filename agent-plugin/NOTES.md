# Datalyst agent plugin — `agent-plugin/` in `cYoren/Datalyst-project`

Finalized Dec 5, 2026. Research + local preparation only. No repo created,
no PR opened, nothing submitted, no GitHub writes.

## Layout (decided by the user, Dec 5, 2026, 10:48 -03)

One existing repo, one directory. No new org, no new repo — the user
rejected both one-repo-per-plugin ("thousands of repositories") and a
separate monorepo.

- **Source repo (private):** `cYoren/Datalyst-project`, directory `agent-plugin/`
- **Public snapshot:** `cYoren/datalyst` — the directory ships there on the
  next export (see the export-ignore verdict below)
- **This draft:** `~/workspace/datalyst-platforms/agent-plugin/` — copy these
  files into `agent-plugin/` at the root of Datalyst-project. (The earlier
  working draft `~/workspace/datalyst-platforms/grok-build/` is superseded;
  its NOTES.md points here.)

## What the directory holds (both file sets, one directory)

| File | Format / host |
|---|---|
| `.grok-plugin/plugin.json` | Grok-native manifest (name `datalyst`, 1.0.0, AGPL-3.0-only) |
| `.mcp.json` | Grok-native MCP config (`type: "http"`) |
| `plugin.json` | Agent Plugins open standard, root manifest (`$schema: agent-plugins.org`) — Hermes + other Agent Plugins hosts |
| `mcp.json` | Agent Plugins MCP config (`type: "streamable-http"`) |
| `skills/datalyst/SKILL.md` | Shared skill, "log by talking" (25 tools) |
| `marketplace-entry.json` | Exact Grok catalog entry (SHA = TODO) |
| `README.md` | Endpoints, credentials, install (both hosts) |
| `LICENSE` | AGPL-3.0 (copied from the Datalyst repo) |
| `NOTES.md` | This file |

Both manifests name the plugin `datalyst`, version 1.0.0, author
Gustavo Marcelino, homepage https://www.datalyst.one, repository
https://github.com/cYoren/datalyst. Keep the two MCP configs in sync
(same URL, same `Authorization: Bearer ${DATALYST_API_KEY}` header).

## Verdicts (verified Dec 5, 2026)

### 1. Grok catalog entry DOES support a subdirectory — CONFIRMED

The catalog entry for a remote source accepts a `path` field naming a
relative subdirectory inside the repo:

```json
{ "name": "datalyst",
  "source": { "source": "url",
              "url": "https://github.com/cYoren/datalyst.git",
              "sha": "<full 40-char lowercase commit SHA>",
              "path": "agent-plugin" } }
```

Evidence:
- `validate-catalog.py` (xai-org/plugin-marketplace, main) explicitly
  validates `source.path`: "must be a relative subdirectory inside the
  repo (no leading '/', no '..', no backslashes)".
- `generate-plugin-index.py` resolves it via
  `plugin_catalog.plugin_root_for_fetch(dest, subdir, name)` and errors
  if the path is missing.
- Live precedent in the current catalog (37 plugins): `mongodb`
  (`path: "plugins/mongodb"`), `stripe` (`path: "providers/grok/plugin"`),
  `tinyfish` and `browser-use` (both `path: "grok"`), `railway`, `expo`,
  `tableau`, `pstack`, `pi-security` (all `path: "plugins/..."`).
- Direct install already supports it: `grok plugin install cYoren/datalyst#agent-plugin --trust`.
- Simulated `validate-catalog.py` run on this exact entry (with a
  format-valid placeholder SHA): **"Catalog OK", exit 0**.

No fallback needed. The entry in `marketplace-entry.json` is written
this way.

### 2. `agent-plugin/` ships in the public snapshot — EXPECTED, NOT VERIFIED

- Could NOT read the real `.gitattributes` of private
  `cYoren/Datalyst-project`: no local clone of the private repo exists,
  `gh` CLI is not logged in here, and `.gitattributes` is itself
  export-ignored so it is absent from the public snapshot clone
  (`~/workspace/datalyst-review` has no `.gitattributes`).
- The recorded export-ignore list (Dec 3 paced re-read, MEMORY.md) is:
  `clients/`, `src/cloud/`, `src/app/api/admin/study-publication/`,
  `tasks/`, `.gitattributes`, `README.md`, `PRODUCTION.md`.
  `agent-plugin/` is **not** in that list, and `verifier/` (also not
  listed) does ship in the snapshot — so `agent-plugin/` is expected to
  ship. But this is inference from the recorded list, not a read of the
  file. **Do not change `.gitattributes`.**
- The publish checklist below therefore includes an explicit
  confirm-it-appears step after the export. If it does not appear, stop
  and fix the export config — do not file the catalog PR with a SHA that
  lacks the directory.

### 3. Skill frontmatter — `metadata.grok.*` does NOT exist in any verified source

- The live precedent, Firecrawl's listed plugin
  (`firecrawl/firecrawl-grok-plugin`, 13 skills), uses only
  `name` + `description` (+ `allowed-tools`) in `SKILL.md` frontmatter.
  No `metadata.grok.*` anywhere in that repo.
- The Agent Skills spec requires `name` + `description`;
  `allowed-tools` is the established extension.
- Fix applied: added `allowed-tools` to `skills/datalyst/SKILL.md`
  listing all 25 tools as `mcp__datalyst__<tool>` (Firecrawl pattern).
  No `metadata.grok.*` added — there is nothing to add it from.
- `grok plugin validate` passed with this frontmatter (see below).

### 4. `${DATALYST_API_KEY}` expansion — VERIFIED for Grok

Tested Dec 5, 2026 with the real Grok CLI (1.0.104, installed via
`npm install -g @xai-official/grok`):
- `grok plugin validate .` → **"Plugin manifest is valid", exit 0**
  (name datalyst, 1.0.0, 1 skill dir, MCP servers).
- `grok plugin install . --trust` → installed; `grok inspect` shows the
  skill and 1 MCP server (`datalyst (http)`).
- Echo-server probe: a test plugin with header
  `Bearer ${DATALYST_API_KEY}` was installed; with
  `DATALYST_API_KEY=dl_probe_abc123` in the environment, <!-- gitleaks:allow: local test placeholder -->
  `grok mcp doctor` connected to the local echo server and the
  `Authorization` header arrived containing the env value
  (`dl_probe_abc123`), not the literal `${DATALYST_API_KEY}`.
  The installed config files keep the literal `${...}` string; expansion
  happens at MCP connection time from the process environment.
- Conclusion: **Grok expands `${DATALYST_API_KEY}` from the environment
  at connect time.** The SKILL.md/README flow (user exports the key
  before starting Grok Build) is correct and stays as-is.
- Not tested: expansion of the root `mcp.json` on Hermes / other Agent
  Plugins hosts (no Hermes install here). That is the standard Claude
  Code behavior, but treat it as unverified for Hermes until
  `hermes plugins validate` runs.
- Note: `grok mcp doctor` reads the Grok-native `.mcp.json`, not the
  root `mcp.json` — another reason to keep both files in sync.

### 5. Dual-format coexistence — no validator confusion observed

`grok plugin validate` passed with both file sets present (root
`plugin.json` + `mcp.json` AND `.grok-plugin/plugin.json` +
`.mcp.json` in one directory). It read the root Agent Plugins manifest
and still detected the skill dir and MCP servers. Keep both; if either
validator ever complains, split — but nothing observed suggests that.

### 6. MCP tool annotation issue — no package change needed

`archive_tracker`, `archive_experiment`, `complete_experiment` are
marked non-destructive on the server; the audit is still open. The
skill already treats them as sensitive-write / confirm-first regardless
of the server's annotation, and `allowed-tools` includes them (scoping
only — the skill text still requires confirmation). Once the server
annotations are audited, the skill may relax its caution; no change is
needed from the audit to file this package. Do not change the server
from this task.

## Validation runs (all local, Dec 5, 2026)

| Check | Result |
|---|---|
| `python3 -m json.tool` on all 5 JSON files (`.grok-plugin/plugin.json`, `.mcp.json`, `plugin.json`, `mcp.json`, `marketplace-entry.json`) | All valid |
| `grok plugin validate .` (CLI 1.0.104) | **"Plugin manifest is valid", exit 0** — 1 skill dir, MCP servers |
| `grok plugin install . --trust` + `grok inspect` (local only, uninstalled after) | Installed; skill + 1 MCP server discovered |
| `grok mcp doctor` + echo-server probe | `${DATALYST_API_KEY}` expands from env at connect time (see §4) |
| Simulated `validate-catalog.py` on the catalog entry (placeholder SHA) | **"Catalog OK", exit 0** |
| `generate-plugin-index.py` / `--check` | NOT run — needs the real published commit + a fork checkout |
| `hermes plugins validate` | NOT run — needs a local Hermes install |
| `grok plugin validate` on the Hermes-only path | N/A — same directory, same run as above |

Local Grok installs were uninstalled after testing
(`grok plugin list` → "No plugins installed"). Test probe files in
`/tmp` were removed.

## Publish checklist (agent-plugin/ layout)

1. **Commit `agent-plugin/` to private `cYoren/Datalyst-project`**
   (new directory at repo root; do not touch `.gitattributes`). Copy the
   files from `~/workspace/datalyst-platforms/agent-plugin/` verbatim.
2. **Confirm it appears in the public snapshot** `cYoren/datalyst`
   after the next export (check
   `github.com/cYoren/datalyst/tree/main/agent-plugin`, or
   `git ls-remote` + API). If it is missing, STOP — export-ignore
   problem; do not file the catalog PR.
3. **Pin the SHA:** `git ls-remote https://github.com/cYoren/datalyst.git HEAD`
   (after the export containing `agent-plugin/`). Fill it into
   `marketplace-entry.json` (replacing the TODO) — the SHA must be the
   snapshot commit that contains the directory.
4. **Re-run the catalog validator** on the real entry (same simulation
   as above, real SHA) — must print "Catalog OK".
5. **Fork `xai-org/plugin-marketplace`**, add the entry to
   `.grok-plugin/marketplace.json`, run
   `python3 scripts/generate-plugin-index.py`,
   `python3 scripts/validate-catalog.py`,
   `python3 scripts/generate-plugin-index.py --check`, commit the
   regenerated `plugin-index.json`. Open the PR from Gustavo's GitHub
   account, template filled in (endpoints: one,
   `https://www.datalyst.one/api/mcp`; credentials: one Datalyst API key
   header). Review is static; CI must be green.
6. **Hermes (same directory, separate PR):** run
   `hermes plugins validate` first (needs Hermes installed), then open
   the `plugin-catalog/datalyst.yaml` PR to `NousResearch/hermes-agent`
   pinning the same snapshot SHA. The Hermes catalog entry format is in
   `~/workspace/datalyst-platforms/hermes-plugin-package.md`.
7. **Direct install works immediately** once the snapshot commit is
   public, before the catalog PR merges:
   `grok plugin install cYoren/datalyst#agent-plugin --trust`
   (or `grok plugin install datalyst --trust` after listing).
8. **Post-approval:** the Grok form asked for no badge/post. No OAuth
   needed (API-key header is the auth).

## Still missing / blocked

- **The commit itself** — `agent-plugin/` is not in Datalyst-project
  yet; SHA pin, snapshot confirmation, catalog PR all wait on it.
- **Reviewer test account** — still missing everywhere (per the
  submission packets). Grok review is static so it is less load-bearing
  here, but install still needs a Datalyst API key + demo data.
- **OAuth server** — NOT needed for Grok Build. Still the big blocker
  for Claude, ChatGPT/Codex, (probably) Grok Bot — separate track.
- **Icon** — exists: https://www.datalyst.one/icon-512.png (verified
  512×512, Dec 4, 2026); referenced in both manifests.
- **MCP annotation audit** — still open (see §6); no package change
  needed.
- **`hermes plugins validate`** — not run (no Hermes install here).
- **Catalog index regeneration + `--check`** — not run (needs the real
  commit + fork).
