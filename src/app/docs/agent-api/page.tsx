/**
 * Agent API Documentation Page
 * 
 * Human-readable docs for developers and AI agents
 */

import { Metadata } from 'next';
import { siteOrigin, withCanonical } from '@/lib/brand';
import { getI18n } from '@/i18n/server';
import type { Translate } from '@/i18n/translate';

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    return withCanonical('/docs/agent-api', {
        title: t('docs.meta.title'),
        description: t('docs.meta.description'),
    });
}

export default async function AgentApiDocsPage() {
    const baseUrl = siteOrigin();
    const { t } = await getI18n();

    return (
        <div className="min-h-dvh safe-area-page bg-[var(--color-bg-subtle)]">
            <div className="max-w-4xl mx-auto px-4 py-12">
                {/* Header */}
                <div className="mb-12">
                    <h1 className="text-4xl font-bold text-[var(--color-text-primary)] mb-4">
                        {t('docs.title')}
                    </h1>
                    <p className="text-xl text-[var(--color-text-secondary)] ">
                        {t('docs.lede')}
                    </p>
                </div>

                <ConnectAnAgent t={t} />

                {/* Quick Start */}
                <section className="mb-12 bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-6 ">
                    <h2 className="text-2xl font-semibold mb-4 text-[var(--color-text-primary)] ">
                        {t('docs.quickStart.title')}
                    </h2>

                    <div className="space-y-4">
                        <div>
                            <h3 className="font-medium text-[var(--color-text-primary)] mb-2">{t('docs.quickStart.step1Title')}</h3>
                            <p className="text-[var(--color-text-secondary)] ">
                                {t('docs.quickStart.step1Before')} <a href="/settings" className="text-[var(--color-violet)] hover:underline">{t('docs.quickStart.step1Settings')}</a> {t('docs.quickStart.step1After')}
                            </p>
                        </div>

                        <div>
                            <h3 className="font-medium text-[var(--color-text-primary)] mb-2">{t('docs.quickStart.step2Title')}</h3>
                            <pre className="bg-[var(--color-bg-subtle)] text-[var(--color-teal)] p-4 rounded-[var(--radius-card)] overflow-x-auto text-sm">
                                {`curl -H "X-API-Key: sk_your_key" \\
  ${baseUrl}/api/v1/protocols`}
                            </pre>
                        </div>

                        <div>
                            <h3 className="font-medium text-[var(--color-text-primary)] mb-2">{t('docs.quickStart.step3Title')}</h3>
                            <pre className="bg-[var(--color-bg-subtle)] text-[var(--color-teal)] p-4 rounded-[var(--radius-card)] overflow-x-auto text-sm">
                                {`curl -X POST -H "X-API-Key: sk_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{"protocolId": "magnesium-sleep-v1"}' \\
  ${baseUrl}/api/v1/agent/trial`}
                            </pre>
                        </div>

                        <div>
                            <h3 className="font-medium text-[var(--color-text-primary)] mb-2">{t('docs.quickStart.step4Title')}</h3>
                            <pre className="bg-[var(--color-bg-subtle)] text-[var(--color-teal)] p-4 rounded-[var(--radius-card)] overflow-x-auto text-sm">
                                {`curl -X POST -H "X-API-Key: sk_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{
    "trialId": "cmlb87yie00073j9ok1fmjw8u",
    "date": "2025-01-15",
    "entries": [
      {"subvariableId": "cmlb87xic00043j9o9u7u6ij4", "value": true},
      {"subvariableId": "cmlb87xic00053j9okcpua2af", "value": 7.5}
    ]
  }' \\
  ${baseUrl}/api/v1/agent/log`}
                            </pre>
                        </div>

                        <div>
                            <h3 className="font-medium text-[var(--color-text-primary)] mb-2">{t('docs.quickStart.step5Title')}</h3>
                            <pre className="bg-[var(--color-bg-subtle)] text-[var(--color-teal)] p-4 rounded-[var(--radius-card)] overflow-x-auto text-sm">
                                {`curl -H "X-API-Key: sk_your_key" \\
  ${baseUrl}/api/v1/agent/results/trial_abc123`}
                            </pre>
                        </div>
                    </div>
                </section>

                {/* cURL Examples */}
                <section className="mb-12 bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-6 ">
                    <h2 className="text-2xl font-semibold mb-4 text-[var(--color-text-primary)] ">
                        {t('docs.curl.title')}
                    </h2>
                    <div className="space-y-4">
                        <div>
                            <h3 className="font-medium text-[var(--color-text-primary)] mb-2">{t('docs.curl.invalidKey')}</h3>
                            <pre className="bg-[var(--color-bg-subtle)] text-[var(--color-teal)] p-4 rounded-[var(--radius-card)] overflow-x-auto text-sm">
                                {`curl -i -X POST ${baseUrl}/api/v1/agent/trial \\
  -H "X-API-Key: sk_invalid" \\
  -H "Content-Type: application/json" \\
  -d '{"protocolId":"magnesium-sleep-v1"}'`}
                            </pre>
                        </div>

                        <div>
                            <h3 className="font-medium text-[var(--color-text-primary)] mb-2">{t('docs.curl.validation')}</h3>
                            <pre className="bg-[var(--color-bg-subtle)] text-[var(--color-teal)] p-4 rounded-[var(--radius-card)] overflow-x-auto text-sm">
                                {`curl -i -X POST ${baseUrl}/api/v1/agent/log \\
  -H "X-API-Key: sk_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{"trialId":"trial_abc123","date":"2026/02/06","entries":[]}'`}
                            </pre>
                        </div>

                        <div>
                            <h3 className="font-medium text-[var(--color-text-primary)] mb-2">{t('docs.curl.rateLimit')}</h3>
                            <pre className="bg-[var(--color-bg-subtle)] text-[var(--color-teal)] p-4 rounded-[var(--radius-card)] overflow-x-auto text-sm">
                                {`curl -i -X POST ${baseUrl}/api/v1/agent/log \\
  -H "X-API-Key: sk_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{"trialId":"trial_abc123","date":"2026-02-06","entries":[{"subvariableId":"sv_x","value":1}]}'`}
                            </pre>
                            <p className="text-sm text-[var(--color-text-secondary)] mt-2">
                                {t('docs.curl.rateLimitBefore')} <code>X-RateLimit-Limit</code>{t('docs.curl.rateLimitComma')} <code>X-RateLimit-Remaining</code>{t('docs.curl.rateLimitAnd')} <code>X-RateLimit-Reset</code> {t('docs.curl.rateLimitAfter')}
                            </p>
                        </div>
                    </div>
                </section>

                {/* Authentication */}
                <section className="mb-12 bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-6 ">
                    <h2 className="text-2xl font-semibold mb-4 text-[var(--color-text-primary)] ">
                        {t('docs.auth.title')}
                    </h2>
                    <p className="text-[var(--color-text-secondary)] mb-4">
                        {t('docs.auth.before')} <code className="bg-[var(--color-bg-subtle)] px-2 py-1 rounded">X-API-Key</code> {t('docs.auth.middle')} <code className="bg-[var(--color-bg-subtle)] px-2 py-1 rounded">Authorization: Bearer</code>{t('docs.auth.after')}
                    </p>
                    <pre className="bg-[var(--color-bg-subtle)] text-[var(--color-teal)] p-4 rounded-[var(--radius-card)] overflow-x-auto text-sm">
                        {`X-API-Key: sk_your_api_key_here`}
                    </pre>
                </section>

                {/* Endpoints */}
                <section className="mb-12">
                    <h2 className="text-2xl font-semibold mb-6 text-[var(--color-text-primary)] ">
                        {t('docs.endpoints.title')}
                    </h2>

                    <div className="space-y-6">
                        {/* GET /protocols */}
                        <div className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-6 ">
                            <div className="flex items-center gap-3 mb-3">
                                <span className="bg-[var(--color-teal)]/15 text-[var(--color-teal)] px-2 py-1 rounded text-sm font-mono">GET</span>
                                <code className="text-[var(--color-text-primary)] font-mono">/api/v1/protocols</code>
                            </div>
                            <p className="text-[var(--color-text-secondary)] ">
                                {t('docs.endpoints.protocols')}
                            </p>
                        </div>

                        {/* POST /agent/trial */}
                        <div className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-6 ">
                            <div className="flex items-center gap-3 mb-3">
                                <span className="bg-[var(--color-violet)]/15 text-[var(--color-violet)] px-2 py-1 rounded text-sm font-mono">POST</span>
                                <code className="text-[var(--color-text-primary)] font-mono">/api/v1/agent/trial</code>
                            </div>
                            <p className="text-[var(--color-text-secondary)] mb-3">
                                {t('docs.endpoints.trial')}
                            </p>
                            <div className="text-sm">
                                <span className="font-medium text-[var(--color-text-primary)] ">{t('docs.endpoints.body')}</span>
                                <pre className="bg-[var(--color-bg-subtle)] p-2 rounded mt-1 text-xs">
                                    {`{ "protocolId": "magnesium-sleep-v1", "duration": 14 }`}
                                </pre>
                            </div>
                        </div>

                        {/* POST /agent/log */}
                        <div className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-6 ">
                            <div className="flex items-center gap-3 mb-3">
                                <span className="bg-[var(--color-violet)]/15 text-[var(--color-violet)] px-2 py-1 rounded text-sm font-mono">POST</span>
                                <code className="text-[var(--color-text-primary)] font-mono">/api/v1/agent/log</code>
                            </div>
                            <p className="text-[var(--color-text-secondary)] mb-3">
                                {t('docs.endpoints.log')}
                            </p>
                            <div className="text-sm">
                                <span className="font-medium text-[var(--color-text-primary)] ">{t('docs.endpoints.body')}</span>
                                <pre className="bg-[var(--color-bg-subtle)] p-2 rounded mt-1 text-xs">
                                    {`{
  "trialId": "trial_abc123",
  "date": "2025-01-15",
  "entries": [
    { "subvariableId": "sv_xxx", "value": 7.5 }
  ]
}`}
                                </pre>
                            </div>
                        </div>

                        {/* GET /agent/results */}
                        <div className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-6 ">
                            <div className="flex items-center gap-3 mb-3">
                                <span className="bg-[var(--color-teal)]/15 text-[var(--color-teal)] px-2 py-1 rounded text-sm font-mono">GET</span>
                                <code className="text-[var(--color-text-primary)] font-mono">/api/v1/agent/results/{'{trialId}'}</code>
                            </div>
                            <p className="text-[var(--color-text-secondary)] ">
                                {t('docs.endpoints.results')}
                            </p>
                        </div>
                    </div>
                </section>

                {/* Blockchain Verification */}
                <section className="mb-12 bg-[var(--color-violet)]/10 rounded-[var(--radius-card)] p-6">
                    <h2 className="text-2xl font-semibold mb-4 text-[var(--color-text-primary)] ">
                        {t('docs.proof.title')}
                    </h2>
                    <p className="text-[var(--color-text-secondary)] mb-4">
                        {t('docs.proof.before')} <strong>Base L2</strong> {t('docs.proof.middle')}
                        <a href="https://attest.sh" className="text-[var(--color-violet)] hover:underline ml-1" target="_blank" rel="noopener">
                            Ethereum Attestation Service (EAS)
                        </a>{t('docs.proof.after')}
                    </p>
                    <div className="bg-[var(--color-bg-card)] rounded p-4">
                        <div className="text-sm text-[var(--color-text-secondary)] ">
                            <strong>{t('docs.proof.schemaUid')}</strong><br />
                            <code className="text-xs break-all">0x121062e4b9590b821fddeec7affc8d5ed417c04ef7bc9f58e05be185f6e3b071</code>
                        </div>
                    </div>
                </section>

                {/* OpenAPI */}
                <section className="mb-12 bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-6 ">
                    <h2 className="text-2xl font-semibold mb-4 text-[var(--color-text-primary)] ">
                        {t('docs.openapi.title')}
                    </h2>
                    <p className="text-[var(--color-text-secondary)] mb-4">
                        {t('docs.openapi.body')}
                    </p>
                    <a
                        href="/api/openapi.json"
                        className="inline-flex items-center gap-2 bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] px-4 py-2 rounded-[var(--radius-card)] hover:bg-[var(--color-bg-subtle)] transition"
                    >
                        <code>/api/openapi.json</code>
                    </a>
                </section>

                {/* Rate Limits */}
                <section className="bg-[var(--color-bg-card)] rounded-[var(--radius-card)] p-6 ">
                    <h2 className="text-2xl font-semibold mb-4 text-[var(--color-text-primary)] ">
                        {t('docs.rate.title')}
                    </h2>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left tabular-nums">
                            <thead>
                                <tr className="border-b ">
                                    <th className="py-2 pr-4 text-[var(--color-text-primary)] ">{t('docs.rate.endpoint')}</th>
                                    <th className="py-2 text-[var(--color-text-primary)] ">{t('docs.rate.limit')}</th>
                                </tr>
                            </thead>
                            <tbody className="text-[var(--color-text-secondary)] ">
                                <tr className="border-b ">
                                    <td className="py-2 pr-4">{t('docs.rate.allEndpoints')}</td>
                                    <td className="py-2">{t('docs.rate.perMinute', { n: 60 })}</td>
                                </tr>
                                <tr>
                                    <td className="py-2 pr-4">POST /agent/log</td>
                                    <td className="py-2">{t('docs.rate.perMinute', { n: 30 })}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p className="mt-3 text-sm text-[var(--color-text-secondary)] ">
                        {t('docs.rate.note')}
                    </p>
                </section>

                {/* Footer */}
                <footer className="mt-12 text-center text-[var(--color-text-secondary)] text-sm">
                    <p>
                        {t('docs.footer.questions')} <a href="mailto:support@datalyst.one" className="text-[var(--color-violet)] hover:underline">support@datalyst.one</a>
                    </p>
                </footer>
            </div>
        </div>
    );
}

const MCP_URL = 'https://www.datalyst.one/api/mcp';

const MCP_TOOLS: [string, string][] = [
    ['list_trackers', 'docs.mcp.tool.listTrackers'],
    ['list_templates', 'docs.mcp.tool.listTemplates'],
    ['create_tracker_from_template', 'docs.mcp.tool.createTrackerFromTemplate'],
    ['update_tracker', 'docs.mcp.tool.updateTracker'],
    ['archive_tracker', 'docs.mcp.tool.archiveTracker'],
    ['save_template_from_tracker', 'docs.mcp.tool.saveTemplateFromTracker'],
    ['get_today', 'docs.mcp.tool.getToday'],
    ['log_checkin', 'docs.mcp.tool.logCheckin'],
    ['log_checkins', 'docs.mcp.tool.logCheckins'],
    ['update_entry', 'docs.mcp.tool.updateEntry'],
    ['get_entries', 'docs.mcp.tool.getEntries'],
    ['get_correlations', 'docs.mcp.tool.getCorrelations'],
    ['get_insights', 'docs.mcp.tool.getInsights'],
    ['list_experiments', 'docs.mcp.tool.listExperiments'],
    ['create_experiment', 'docs.mcp.tool.createExperiment'],
    ['complete_experiment', 'docs.mcp.tool.completeExperiment'],
    ['archive_experiment', 'docs.mcp.tool.archiveExperiment'],
    ['get_experiment_results', 'docs.mcp.tool.getExperimentResults'],
    ['export_data', 'docs.mcp.tool.exportData'],
];

function Code({ children }: { children: string }) {
    return (
        <pre className="bg-gray-900 text-green-400 p-4 rounded-lg overflow-x-auto text-sm">{children}</pre>
    );
}

function ConnectAnAgent({ t }: { t: Translate }) {
    return (
        <section id="connect-an-agent" className="mb-12 bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm space-y-6">
            <div className="space-y-2">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white">{t('docs.mcp.title')}</h2>
                <p className="text-gray-600 dark:text-gray-300">
                    {t('docs.mcp.body')}
                </p>
                <p className="text-gray-600 dark:text-gray-300">
                    {t('docs.mcp.serverUrlBefore')} <code className="bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded break-all">{MCP_URL}</code> {t('docs.mcp.serverUrlMiddle')} <a href="/settings" className="text-[var(--color-accent)] hover:underline">{t('docs.mcp.serverUrlSettings')}</a>{t('docs.mcp.serverUrlAfter1')} <code>&lt;key&gt;</code> {t('docs.mcp.serverUrlAfter2')}
                </p>
            </div>

            <div className="space-y-2">
                <h3 className="font-medium text-gray-900 dark:text-white">Claude Code</h3>
                <Code>{`claude mcp add --transport http datalyst ${MCP_URL} --header "Authorization: Bearer <key>"`}</Code>
            </div>

            <div className="space-y-2">
                <h3 className="font-medium text-gray-900 dark:text-white">Claude Desktop</h3>
                <p className="text-gray-600 dark:text-gray-300">
                    {t('docs.mcp.claudeDesktopBefore')} <code>claude_desktop_config.json</code> {t('docs.mcp.claudeDesktopAfter')}
                </p>
                <Code>{`{
  "mcpServers": {
    "datalyst": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "${MCP_URL}", "--header", "Authorization:\${DATALYST_AUTH}"],
      "env": { "DATALYST_AUTH": "Bearer <key>" }
    }
  }
}`}</Code>
            </div>

            <div className="space-y-2">
                <h3 className="font-medium text-gray-900 dark:text-white">Cursor</h3>
                <p className="text-gray-600 dark:text-gray-300">{t('docs.mcp.cursorBefore')} <code>~/.cursor/mcp.json</code> {t('docs.mcp.cursorMiddle1')} <code>.cursor/mcp.json</code> {t('docs.mcp.cursorMiddle2')}</p>
                <Code>{`{
  "mcpServers": {
    "datalyst": {
      "url": "${MCP_URL}",
      "headers": { "Authorization": "Bearer <key>" }
    }
  }
}`}</Code>
            </div>

            <div className="space-y-2">
                <h3 className="font-medium text-gray-900 dark:text-white">Muse</h3>
                <p className="text-gray-600 dark:text-gray-300">
                    {t('docs.mcp.museBody')}
                </p>
                <Code>{`Create a custom connector named Datalyst for the remote MCP server at ${MCP_URL}. It uses Streamable HTTP, with my API token in an Authorization: Bearer header.`}</Code>
            </div>

            <div className="space-y-2">
                <h3 className="font-medium text-gray-900 dark:text-white">Muse Code</h3>
                <p className="text-gray-600 dark:text-gray-300">
                    {t('docs.mcp.museCodeBody')}
                </p>
                <Code>{`{
  "schema_version": 1,
  "mcp_servers": {
    "datalyst": {
      "transport": "streamable_http",
      "url": "${MCP_URL}",
      "headers": { "Authorization": "Bearer <key>" }
    }
  }
}`}</Code>
            </div>

            <div className="space-y-2">
                <h3 className="font-medium text-gray-900 dark:text-white">Codex</h3>
                <p className="text-gray-600 dark:text-gray-300">
                    {t('docs.mcp.codexBody')}
                </p>
                <Code>{`export DATALYST_API_KEY=<key>
codex mcp add datalyst --url ${MCP_URL} --bearer-token-env-var DATALYST_API_KEY`}</Code>
            </div>

            <div className="space-y-2">
                <h3 className="font-medium text-gray-900 dark:text-white">Grok</h3>
                <p className="text-gray-600 dark:text-gray-300">
                    {t('docs.mcp.grokBody')}
                </p>
                <Code>{`grok mcp add --transport http datalyst ${MCP_URL} --header "Authorization: Bearer <key>"`}</Code>
            </div>

            <div className="space-y-2">
                <h3 className="font-medium text-gray-900 dark:text-white">{t('docs.mcp.chatgpt')}</h3>
                <p className="text-gray-600 dark:text-gray-300">
                    {t('docs.mcp.chatgptBody')}
                </p>
                <Code>{`{
  "model": "gpt-5",
  "tools": [{
    "type": "mcp",
    "server_label": "datalyst",
    "server_url": "${MCP_URL}",
    "headers": { "Authorization": "Bearer <key>" },
    "require_approval": "never"
  }],
  "input": "What did I log today? My local date is 2026-10-06."
}`}</Code>
            </div>

            <div className="space-y-2">
                <h3 className="font-medium text-gray-900 dark:text-white">{t('docs.mcp.tools')}</h3>
                <ul className="space-y-1 text-gray-600 dark:text-gray-300">
                    {MCP_TOOLS.map(([name, key]) => (
                        <li key={name}><code className="text-gray-900 dark:text-white">{name}</code>: {t(key)}</li>
                    ))}
                </ul>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                    {t('docs.mcp.localNote')}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                    {t('docs.mcp.toolsNote')}
                </p>
            </div>
        </section>
    );
}
