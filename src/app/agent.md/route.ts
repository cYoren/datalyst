const body = `---
title: Datalyst
description: Symptom, habit and medication tracking. See how what you do relates to how you feel, with real statistical correlations, and keep doses, supplements and lab results in one timeline.
---

# Datalyst

Datalyst is a symptom, habit and medication tracker. People log how they feel and what they do, record medications, supplements and doses, keep lab results with their source, and read all of it in one timeline. It can also run personal experiments, and research teams can run a two-condition study with many participants through the studies area at /lab/studies. No pilot study has run there yet.

## Public resources

- API catalog: https://datalyst.one/.well-known/api-catalog
- OpenAPI specification: https://datalyst.one/api/openapi.json
- Agent API documentation: https://datalyst.one/docs/agent-api
- Agent skills: https://datalyst.one/.well-known/agent-skills/index.json
- Sitemap: https://datalyst.one/sitemap.xml

## MCP server

Datalyst runs a remote MCP server at https://www.datalyst.one/api/mcp (Streamable HTTP). Authenticate with "Authorization: Bearer <key>" using a key the user creates in Settings. Tools: list_trackers, create_tracker, create_tracker_from_template, update_tracker, archive_tracker, save_template_from_tracker, list_templates, get_today, parse_log, log_checkin, log_checkins, update_entry, get_entries, get_correlations, get_insights, list_experiments, create_experiment, complete_experiment, archive_experiment, get_experiment_results, export_data. Studies, with a key that has the research scopes: get_study_protocol_schema, create_study_draft, list_studies, get_study_evidence. A draft never recruits anybody; the researcher opens recruitment in Lab. Setup for Claude, Codex, Muse, Grok and Cursor: https://www.datalyst.one/docs/agent-api#connect-an-agent

    claude mcp add --transport http datalyst https://www.datalyst.one/api/mcp --header "Authorization: Bearer <key>"

    Codex: export DATALYST_API_KEY=<key>, then codex mcp add datalyst --url https://www.datalyst.one/api/mcp --bearer-token-env-var DATALYST_API_KEY (check with /mcp).

    Muse: ask in chat to create a custom connector named Datalyst for the remote MCP server at https://www.datalyst.one/api/mcp (Streamable HTTP, Authorization: Bearer header). Enter the key only in Muse's secure credentials prompt, never in chat. Muse Code reads ~/.config/muse/settings.json with mcp_servers.datalyst { transport: "streamable_http", url: "https://www.datalyst.one/api/mcp", headers: { Authorization: "Bearer <key>" } }.

    Grok: add a custom connector with URL https://www.datalyst.one/api/mcp and an Authorization: Bearer <key> header field, or run grok mcp add --transport http datalyst https://www.datalyst.one/api/mcp --header "Authorization: Bearer <key>". A key in the URL is never accepted.

    Web agents cannot reach a self-hosted server on localhost; use the public URL above or a public address.

## Log by talking

Start with list_trackers or get_today (pass the user's local date). parse_log turns a sentence like "slept 6h, headache 7, no coffee" into proposals and saves nothing: read them back to the user, confirm them, then save them in one call with log_checkins. If a tracker is missing, create it with create_tracker or from a template with create_tracker_from_template. A mistaken log can be fixed with update_entry. While an experiment is ACTIVE only progress is returned.

## Agent API

The REST agent API accepts the same key in an X-API-Key or Authorization: Bearer header. Users create keys in Settings (read, write, and the separate research:read / research:write scopes). Do not put keys in URLs, browser code, or logs.

## Data boundary

Datalyst handles personal symptom, habit, and health-related data. Use only data for which the user has authority and follow the API's ownership, retention, and consent rules. Statistical associations are not medical diagnoses or guarantees.
`;

export function GET() {
  return new Response(body, {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "x-markdown-tokens": String(Math.ceil(body.length / 4)),
    },
  });
}
