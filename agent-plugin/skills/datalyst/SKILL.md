---
name: datalyst
description: Track symptoms, sleep and mood, find patterns, and run personal n-of-1 experiments by talking. Use when the user mentions sleep, symptoms, mood, habits, energy, caffeine, headaches, or an experiment they are running on themselves.
allowed-tools:
  - mcp__datalyst__list_trackers
  - mcp__datalyst__list_templates
  - mcp__datalyst__get_today
  - mcp__datalyst__get_entries
  - mcp__datalyst__get_correlations
  - mcp__datalyst__get_insights
  - mcp__datalyst__list_experiments
  - mcp__datalyst__get_experiment_results
  - mcp__datalyst__export_data
  - mcp__datalyst__create_tracker
  - mcp__datalyst__create_tracker_from_template
  - mcp__datalyst__update_tracker
  - mcp__datalyst__save_template_from_tracker
  - mcp__datalyst__parse_log
  - mcp__datalyst__log_checkin
  - mcp__datalyst__log_checkins
  - mcp__datalyst__update_entry
  - mcp__datalyst__create_experiment
  - mcp__datalyst__archive_tracker
  - mcp__datalyst__archive_experiment
  - mcp__datalyst__complete_experiment
  - mcp__datalyst__get_study_protocol_schema
  - mcp__datalyst__create_study_draft
  - mcp__datalyst__list_studies
  - mcp__datalyst__get_study_evidence
---

# Datalyst

Datalyst is a health tracker with an MCP server. Log by talking — while you code, if you like — and let Datalyst find the patterns.

## Connect

The plugin's `.mcp.json` already points at the MCP server. It needs one
credential, set once by the user:

1. Create an API key in Datalyst Settings at https://www.datalyst.one
   (read + write scopes).
2. Set it as `DATALYST_API_KEY` in your environment before starting Grok
   Build, e.g. `export DATALYST_API_KEY=dl_...`

Server: `https://www.datalyst.one/api/mcp` (Streamable HTTP), header
`Authorization: Bearer <key>`. A key in the URL is never accepted
(`401 { "error": "key_in_url" }`). Full docs:
https://www.datalyst.one/docs/agent-api

## Tools (25)

- Read: `list_trackers`, `list_templates`, `get_today`, `get_entries`,
  `get_correlations`, `get_insights`, `list_experiments`,
  `get_experiment_results`, `export_data`
- Write: `create_tracker`, `create_tracker_from_template`, `update_tracker`,
  `save_template_from_tracker`, `parse_log`, `log_checkin`, `log_checkins`,
  `update_entry`, `create_experiment`
- Sensitive write — confirm with the user first, they are irreversible in
  effect: `archive_tracker`, `archive_experiment`, `complete_experiment`
- Research (needs a key with the research scopes):
  `get_study_protocol_schema`, `create_study_draft`, `list_studies`,
  `get_study_evidence`. A draft never recruits anybody and never accepts
  consent; evidence is pseudonymous, not anonymous, and an ordinary read
  key cannot reach it.

## Log by talking

1. Find the trackers with `list_trackers`, or check what is left today
   with `get_today` (pass the user's local date).
2. Turn a sentence into proposals with `parse_log`. `parse_log` saves
   nothing.
3. Read the proposals back to the user and confirm them. If a tracker is
   missing, create it first with `create_tracker`, or from a saved
   template with `create_tracker_from_template`.
4. Save the confirmed values in one call with `log_checkins`. One bad
   value does not stop the rest: the result says which entries were
   logged and which failed — report the failures and ask what to do.
5. Fix a mistaken log with `update_entry`, using the entry id from
   `get_entries`.
6. Follow up with `get_correlations`, `get_insights` or
   `get_experiment_results` — never recompute the numbers yourself. While
   an experiment is ACTIVE only progress is returned.

## Rules

- Obtain user authority before sending personal habit or health-related
  data.
- Never put the API key in a URL, client bundle, prompt, log, or
  repository.
- Results describe statistical associations. They are not medical
  diagnoses — never present them as one.
