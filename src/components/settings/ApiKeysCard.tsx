'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { useOptionalToast } from '@/components/ui/Toast';
import { useOrigin } from '@/lib/useOrigin';
import { useT } from '@/i18n/client';
import type { Translate } from '@/i18n/translate';

type KeyEvent = {
    id: string;
    action: string;
    createdAt: string;
    logicalDate: string | null;
    habitName: string | null;
};

type ApiKey = {
    id: string;
    name: string;
    prefix: string | null;
    scopes: string[];
    createdAt: string;
    lastUsedAt: string | null;
    appId?: string | null;
    /** The last few things the key did (`ROADMAP.md` S3). Actions only — never a value. */
    events?: KeyEvent[];
};

const ACTION_LABELS: Record<string, string> = {
    read: 'settings.apiKeys.event.read',
    write: 'settings.apiKeys.event.write',
    delete: 'settings.apiKeys.event.delete',
    connect: 'settings.apiKeys.event.connect',
    disconnect: 'settings.apiKeys.event.disconnect',
    'start-trial': 'settings.apiKeys.event.startTrial',
    'complete-experiment': 'settings.apiKeys.event.completeExperiment',
    'create-from-template': 'settings.apiKeys.event.createFromTemplate',
    'update-tracker': 'settings.apiKeys.event.updateTracker',
    'archive-tracker': 'settings.apiKeys.event.archiveTracker',
    'save-template': 'settings.apiKeys.event.saveTemplate',
    'update-entry': 'settings.apiKeys.event.updateEntry',
    'archive-experiment': 'settings.apiKeys.event.archiveExperiment',
};

/**
 * The day is a calendar date, stored at UTC midnight. `toLocaleDateString()` on that timestamp
 * renders the day before anywhere west of UTC, so the string is formatted as a date, not a moment.
 */
function formatDay(iso: string) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
}

function eventLine(event: KeyEvent, t: Translate) {
    const actionKey = ACTION_LABELS[event.action];
    const action = actionKey ? t(actionKey) : event.action;
    const what = event.habitName ? ` (${event.habitName})` : '';
    const day = event.logicalDate
        ? ` ${t('settings.apiKeys.event.on', { date: formatDay(event.logicalDate) })}`
        : '';
    return `${action}${what}${day}`;
}


function formatDate(value: string | null, t: Translate) {
    return value ? new Date(value).toLocaleDateString() : t('settings.apiKeys.never');
}

const SCOPE_LABELS: Record<string, string> = {
    read: 'settings.apiKeys.scope.read',
    write: 'settings.apiKeys.scope.write',
    'research:read': 'settings.apiKeys.scope.researchRead',
    'research:write': 'settings.apiKeys.scope.researchWrite',
    'widget:log': 'settings.apiKeys.scope.widgetLog',
};

function scopeLabels(scopes: string[], t: Translate) {
    return scopes
        .map((scope) => (SCOPE_LABELS[scope] ? t(SCOPE_LABELS[scope]) : scope))
        .join(' + ');
}

export function ApiKeysCard() {
    const t = useT();
    const origin = useOrigin();
    const [keys, setKeys] = useState<ApiKey[]>([]);
    const [name, setName] = useState('');
    const [canWrite, setCanWrite] = useState(false);
    const [researchAccess, setResearchAccess] = useState(false);
    const [creating, setCreating] = useState(false);
    const [newKey, setNewKey] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState('');

    const load = async () => {
        const res = await fetch('/api/user/api-keys');
        if (res.ok) setKeys((await res.json()).keys);
    };

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch('/api/user/api-keys');
                if (res.ok && !cancelled) setKeys((await res.json()).keys);
            } catch {
                if (!cancelled) setError(t('settings.apiKeys.loadError'));
            }
        })();
        return () => { cancelled = true; };
    }, [t]);

    const handleCreate = async () => {
        setCreating(true);
        setError('');
        setNewKey(null);
        setCopied(false);
        try {
            const res = await fetch('/api/user/api-keys', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: name.trim(), scopes: researchAccess
                    ? (canWrite ? ['research:read', 'research:write'] : ['research:read'])
                    : (canWrite ? ['read', 'write'] : ['read']) }),
            });
            const payload = await res.json().catch(() => null);
            if (!res.ok) throw new Error(payload?.error || t('settings.apiKeys.createError'));
            setNewKey(payload.key);
            setName('');
            await load();
        } catch (e) {
            setError(e instanceof Error ? e.message : t('settings.apiKeys.createError'));
        } finally {
            setCreating(false);
        }
    };

    const toast = useOptionalToast();
    const [pendingRevoke, setPendingRevoke] = useState<ApiKey | null>(null);
    const [revoking, setRevoking] = useState(false);

    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 2000);
        return () => clearTimeout(timer);
    }, [copied]);

    const handleRevoke = async (key: ApiKey) => {
        setRevoking(true);
        try {
            const res = await fetch(`/api/user/api-keys/${key.id}`, { method: 'DELETE' });
            if (!res.ok) {
                setError(t('settings.apiKeys.revokeError'));
            } else {
                toast?.info(t('settings.apiKeys.revokedToast', { name: key.name }));
            }
            await load();
        } finally {
            setRevoking(false);
            setPendingRevoke(null);
        }
    };

    const copyKey = async () => {
        if (!newKey) return;
        try {
            await navigator.clipboard.writeText(newKey);
            setCopied(true);
        } catch {
            setError(t('settings.apiKeys.copyError'));
        }
    };

    return (
        <Card className="p-6 space-y-4 paper-lift mt-6">
            <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.apiKeys.title')}</h2>
                <p className="text-sm text-[var(--text-tertiary)]">
                    {t('settings.apiKeys.description')}{' '}
                    <code className="break-all">{`${origin}/api/mcp`}</code>.{' '}
                    <a href="/docs/agent-api#connect-an-agent" className="text-[var(--color-accent)] underline-offset-4 hover:underline">
                        {t('settings.apiKeys.setupGuide')}
                    </a>
                </p>
            </div>

            {newKey && (
                <div className="space-y-2 rounded-lg border border-[var(--color-accent)] bg-[var(--color-bg-subtle)] p-4">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                        {t('settings.apiKeys.newKeyNotice')}
                    </p>
                    <code className="block break-all rounded bg-[var(--color-bg-card)] p-2 text-sm text-[var(--text-primary)] select-all">
                        {newKey}
                    </code>
                    <div className="flex gap-3">
                        <Button size="sm" onClick={copyKey}>{copied ? t('common.actions.copied') : t('settings.apiKeys.copyKey')}</Button>
                        <Button size="sm" variant="outline" onClick={() => setNewKey(null)}>{t('common.actions.done')}</Button>
                    </div>
                </div>
            )}

            <div className="space-y-3">
                <Input
                    label={t('settings.apiKeys.nameLabel')}
                    value={name}
                    maxLength={60}
                    onChange={(event) => setName(event.target.value)}
                    placeholder={t('settings.apiKeys.namePlaceholder')}
                />
                <label className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <input type="checkbox" className="h-5 w-5 accent-[var(--color-accent)]" checked={researchAccess} onChange={event => setResearchAccess(event.target.checked)} />
                    <span>{t('settings.apiKeys.research')}</span>
                </label>
                <label className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <input
                        type="checkbox"
                        className="h-5 w-5 accent-[var(--color-accent)]"
                        checked={canWrite}
                        onChange={(event) => setCanWrite(event.target.checked)}
                    />
                    <span>{researchAccess ? t('settings.apiKeys.writeResearch') : t('settings.apiKeys.write')}</span>
                </label>
                <Button onClick={handleCreate} isLoading={creating} disabled={!name.trim()}>
                    {t('settings.apiKeys.create')}
                </Button>
                {error && <p className="text-sm text-[var(--color-error)]">{error}</p>}
            </div>

            {keys.length > 0 && (
                <ul className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
                    {keys.map((key) => (
                        <li key={key.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div className="min-w-0 space-y-1">
                                <p className="font-medium text-[var(--text-primary)]">{key.name}</p>
                                <p className="text-xs text-[var(--text-tertiary)]">
                                    <code>{key.prefix ?? t('settings.apiKeys.legacy')}…</code> · {scopeLabels(key.scopes, t)} · {t('settings.apiKeys.created')} {formatDate(key.createdAt, t)} · {t('settings.apiKeys.lastUsed')} {formatDate(key.lastUsedAt, t)}
                                </p>
                                {key.events && key.events.length > 0 && (
                                    <ul className="mt-1 space-y-0.5 text-xs text-[var(--text-tertiary)]" aria-label={t('settings.apiKeys.recentActivity', { name: key.name })}>
                                        {key.events.map((event) => (
                                            <li key={event.id}>
                                                {new Date(event.createdAt).toLocaleString()} — {eventLine(event, t)}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                            <Button size="sm" variant="outline" onClick={() => setPendingRevoke(key)}>{t('settings.apiKeys.revoke')}</Button>
                        </li>
                    ))}
                </ul>
            )}
            <ConfirmDialog
                isOpen={pendingRevoke !== null}
                title={t('settings.apiKeys.revokeTitle')}
                description={pendingRevoke ? t('settings.apiKeys.revokeConfirm', { name: pendingRevoke.name }) : ''}
                confirmLabel={t('settings.apiKeys.revokeAction')}
                cancelLabel={t('common.actions.cancel')}
                closeLabel={t('common.actions.close')}
                isLoading={revoking}
                onCancel={() => setPendingRevoke(null)}
                onConfirm={async () => {
                    if (!pendingRevoke) return;
                    await handleRevoke(pendingRevoke);
                }}
            />
        </Card>
    );
}
