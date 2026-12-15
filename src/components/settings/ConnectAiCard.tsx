'use client';

import { useState } from 'react';
import { Check, Copy, MessageSquareText } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { useOrigin } from '@/lib/useOrigin';
import { SELF_HOSTED } from '@/lib/self-hosted';
import { useT } from '@/i18n/client';
import type { Translate } from '@/i18n/translate';

type Client = {
    id: string;
    name: string;
    labelKey?: string;
    steps: (origin: string, key: string, t: Translate) => { text: string; copy?: string }[];
};

const CLIENTS: Client[] = [
    {
        id: 'claude', name: 'Claude',
        steps: (o, k, t) => [
            { text: t('settings.connectAi.step.claudeWeb'), copy: `${o}/api/mcp` },
            { text: t('settings.connectAi.step.header'), copy: `Authorization: Bearer ${k}` },
        ],
    },
    {
        id: 'chatgpt', name: 'ChatGPT',
        steps: (o, k, t) => [
            { text: t('settings.connectAi.step.chatgptWeb'), copy: '' },
            { text: t('settings.connectAi.step.headerUrl'), copy: `${o}/api/mcp` },
            { text: t('settings.connectAi.step.header'), copy: `Authorization: Bearer ${k}` },
        ],
    },
    {
        id: 'claude-code', name: 'Claude Code',
        steps: (o, k, t) => [
            { text: t('settings.connectAi.step.terminal'), copy: `claude mcp add --transport http datalyst ${o}/api/mcp --header "Authorization: Bearer ${k}"` },
        ],
    },
    {
        id: 'muse', name: 'Muse',
        steps: (o, k, t) => [
            { text: t('settings.connectAi.step.muse'), copy: `Create a custom connector named Datalyst for the remote MCP server at ${o}/api/mcp. It uses Streamable HTTP, with my API token in an Authorization: Bearer header.` },
            { text: t('settings.connectAi.step.museHeader'), copy: `Authorization: Bearer ${k}` },
        ],
    },
    {
        id: 'muse-code', name: 'Muse Code',
        steps: (o, k, t) => [
            { text: t('settings.connectAi.step.museCode'), copy: JSON.stringify({ schema_version: 1, mcp_servers: { datalyst: { transport: 'streamable_http', url: `${o}/api/mcp`, headers: { Authorization: `Bearer ${k}` } } } }, null, 2) },
        ],
    },
    {
        id: 'codex', name: 'Codex',
        steps: (o, k, t) => [
            { text: t('settings.connectAi.step.codexEnv'), copy: `export DATALYST_API_KEY=${k}` },
            { text: t('settings.connectAi.step.terminal'), copy: `codex mcp add datalyst --url ${o}/api/mcp --bearer-token-env-var DATALYST_API_KEY` },
        ],
    },
    {
        id: 'grok', name: 'Grok',
        steps: (o, k, t) => [
            { text: t('settings.connectAi.step.grokWeb'), copy: `${o}/api/mcp` },
            { text: t('settings.connectAi.step.header'), copy: `Authorization: Bearer ${k}` },
            { text: t('settings.connectAi.step.grokCli'), copy: `grok mcp add --transport http datalyst ${o}/api/mcp --header "Authorization: Bearer ${k}"` },
        ],
    },
    {
        id: 'cursor', name: 'Cursor and others', labelKey: 'settings.connectAi.client.cursorAndOthers',
        steps: (o, k, t) => [
            { text: t('settings.connectAi.step.mcpSettings'), copy: JSON.stringify({ mcpServers: { datalyst: { url: `${o}/api/mcp`, headers: { Authorization: `Bearer ${k}` } } } }, null, 2) },
        ],
    },
];

// Our own clients only talk to Datalyst Cloud, so self-hosted servers don't list them.
const CLOUD_CLIENTS: Client[] = [
    {
        id: 'chrome', name: 'Chrome',
        steps: (_o, k, t) => [{ text: t('settings.connectAi.step.chrome'), copy: k }],
    },
    {
        id: 'watch', name: 'Apple Watch',
        steps: (_o, k, t) => [{ text: t('settings.connectAi.step.watch'), copy: k }],
    },
];
const ALL_CLIENTS = SELF_HOSTED ? CLIENTS : [...CLIENTS, ...CLOUD_CLIENTS];

/**
 * One tap: creates a read + write key for the chosen assistant and shows exactly what to paste.
 * After that the user logs by talking: "slept 6 hours, headache 7 at 3pm".
 */
export function ConnectAiCard() {
    const t = useT();
    const [client, setClient] = useState<Client>(CLIENTS[0]);
    const [key, setKey] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState<string | null>(null);
    const [error, setError] = useState('');

    const origin = useOrigin();
    const isLocal = /\/\/(localhost|127\.|0\.0\.0\.0|192\.168\.|10\.)/.test(origin);

    const displayName = (c: Client) => (c.labelKey ? t(c.labelKey) : c.name);

    const connect = async () => {
        setBusy(true);
        setError('');
        try {
            const res = await fetch('/api/user/api-keys', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: displayName(client), scopes: ['read', 'write'] }),
            });
            const payload = await res.json().catch(() => null);
            if (!res.ok) throw new Error(payload?.error || t('settings.connectAi.createError'));
            setKey(payload.key);
        } catch (e) {
            setError(e instanceof Error ? e.message : t('settings.connectAi.createError'));
        } finally {
            setBusy(false);
        }
    };

    const copy = async (value: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(value);
        } catch {
            setError(t('settings.connectAi.copyError'));
        }
    };

    return (
        <Card id="connect-ai" className="p-6 space-y-5 scroll-mt-24">
            <div className="flex items-start gap-3">
                <MessageSquareText className="mt-1 h-5 w-5 shrink-0 text-[var(--color-accent)]" aria-hidden />
                <div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.connectAi.title')}</h2>
                    <p className="text-sm text-[var(--text-secondary)]">
                        {t('settings.connectAi.description')}
                    </p>
                </div>
            </div>

            <div role="tablist" aria-label={t('settings.connectAi.assistantLabel')} className="flex flex-wrap gap-2">
                {ALL_CLIENTS.map((c) => (
                    <button
                        key={c.id}
                        role="tab"
                        aria-selected={client.id === c.id}
                        onClick={() => { setClient(c); setKey(null); setCopied(null); }}
                        className={cn(
                            'min-h-[44px] rounded-full px-4 text-sm font-medium transition-colors',
                            client.id === c.id
                                ? 'bg-[var(--color-accent)] text-[var(--color-on-accent,#fff)]'
                                : 'bg-[var(--color-bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        )}
                    >
                        {displayName(c)}
                    </button>
                ))}
            </div>

            {!key ? (
                <Button onClick={connect} isLoading={busy}>{t('settings.connectAi.connect', { name: displayName(client) })}</Button>
            ) : (
                <div className="space-y-4">
                    {client.steps(origin, key, t).map((step) => (
                        <div key={step.text} className="space-y-2">
                            <p className="text-sm text-[var(--text-secondary)]">{step.text}</p>
                            {step.copy && (
                                <div className="flex items-start gap-2">
                                    <code className="block min-w-0 flex-1 whitespace-pre-wrap break-all rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] p-3 text-xs text-[var(--text-primary)] select-all">
                                        {step.copy}
                                    </code>
                                    <button
                                        onClick={() => void copy(step.copy!)}
                                        aria-label={t('common.actions.copy')}
                                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-card)] text-[var(--text-secondary)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--text-primary)]"
                                    >
                                        {copied === step.copy ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                    <p className="text-xs text-[var(--text-tertiary)]">
                        {t('settings.connectAi.keyNotice')}
                    </p>
                </div>
            )}
            {isLocal && (client.id === 'claude' || client.id === 'chatgpt' || client.id === 'muse' || client.id === 'grok') && (
                <p className="text-xs text-[var(--text-tertiary)]">
                    {t('settings.connectAi.localWarning')}
                </p>
            )}
            {error && <p className="text-sm text-[var(--color-error)]" role="alert">{error}</p>}
        </Card>
    );
}
