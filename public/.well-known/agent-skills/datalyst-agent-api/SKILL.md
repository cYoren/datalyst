# Datalyst Agent API

Use the public discovery resources first:

- API catalog: https://datalyst.one/.well-known/api-catalog
- OpenAPI: https://datalyst.one/api/openapi.json
- Authentication: https://datalyst.one/auth.md
- Human-readable docs: https://datalyst.one/docs/agent-api

## MCP server (preferred)

If your client speaks MCP, connect to `https://www.datalyst.one/api/mcp` (Streamable HTTP) with the header `Authorization: Bearer <key>`. Tools: list_trackers, create_tracker, create_tracker_from_template, update_tracker, archive_tracker, save_template_from_tracker, list_templates, get_today, parse_log, log_checkin, log_checkins, update_entry, get_entries, get_correlations, get_insights, list_experiments, create_experiment, complete_experiment, archive_experiment, get_experiment_results, export_data.

Research studies need a key with the research scopes. Tools: get_study_protocol_schema, create_study_draft (research:write), list_studies and get_study_evidence (research:read). A draft never recruits anybody and never accepts consent: the researcher opens recruitment in Lab. Study evidence is pseudonymous, not anonymous, and an ordinary read key cannot reach it.

Setup guide: https://datalyst.one/docs/agent-api#connect-an-agent

## Connect with Muse, Grok, Codex, Claude

All of these talk to the same MCP server at `https://www.datalyst.one/api/mcp` (Streamable HTTP). The key goes in an `Authorization: Bearer <key>` header, and the key is created in Datalyst Settings with the read and write scopes. A key in the URL is never accepted (`401 { "error": "key_in_url" }`). Web agents cannot reach a self-hosted server on localhost; use the public URL above or a public address.

- **Muse:** there is no form for this. Ask Muse in chat: "Create a custom connector named Datalyst for the remote MCP server at https://www.datalyst.one/api/mcp. It uses Streamable HTTP, with my API token in an Authorization: Bearer header." Enter the key only in Muse's secure credentials prompt, never in chat. Muse Code reads `~/.config/muse/settings.json`:
  ```json
  {
    "schema_version": 1,
    "mcp_servers": {
      "datalyst": {
        "transport": "streamable_http",
        "url": "https://www.datalyst.one/api/mcp",
        "headers": { "Authorization": "Bearer <key>" }
      }
    }
  }
  ```
- **Grok:** add a custom connector (Connectors, New Connector, Custom, Remote HTTPS) with URL `https://www.datalyst.one/api/mcp` and an `Authorization: Bearer <key>` header field. Or use the Grok CLI: `grok mcp add --transport http datalyst https://www.datalyst.one/api/mcp --header "Authorization: Bearer <key>"`.
- **Codex:** export the key first, then add the server: `export DATALYST_API_KEY=<key>` (add it to your shell profile) and `codex mcp add datalyst --url https://www.datalyst.one/api/mcp --bearer-token-env-var DATALYST_API_KEY`. Or put it in `~/.codex/config.toml` under `[mcp_servers.datalyst]` with `url` and `bearer_token_env_var = "DATALYST_API_KEY"`. Check it with `/mcp`.
- **Claude:** `claude mcp add --transport http datalyst https://www.datalyst.one/api/mcp --header "Authorization: Bearer <key>"`.

## Log by talking

1. Find the trackers with list_trackers, or check what is left today with get_today (pass the user's local date).
2. Turn a sentence into proposals with parse_log. parse_log saves nothing.
3. Read the proposals back to the user and confirm them. If a tracker is missing, create it first with create_tracker, or from a saved template with create_tracker_from_template.
4. Save the confirmed values in one call with log_checkins. One bad value does not stop the rest: the result says which entries were logged and which failed, so report the failures and ask what to do.
5. Fix a mistaken log with update_entry, using the entry id from get_entries.
6. Follow up with get_correlations, get_insights or get_experiment_results — never recompute the numbers yourself. While an experiment is ACTIVE only progress is returned.

## REST workflow

1. Ask the user to create an API key in Datalyst Settings (read, or read and write).
2. List available protocols with `GET /api/v1/protocols`.
3. Start a trial with `POST /api/v1/agent/trial`.
4. Log daily data with `POST /api/v1/agent/log`.
5. Retrieve analysis with `GET /api/v1/agent/results/{trialId}`.

Send the key only in the `X-API-Key` or `Authorization: Bearer` header. Never expose it in a URL, client bundle, prompt, log, or repository. Obtain user authority before sending personal habit or health-related data. Results describe statistical associations and are not medical diagnoses.
