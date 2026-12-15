'use client';

import React from 'react';
import useSWR from 'swr';
import { LoaderCircle, ShieldCheck, Unplug } from 'lucide-react';
import { fetcher } from '@/lib/hooks';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n/client';
import type { Translate } from '@/i18n/translate';

interface ConnectedAppView {
    id: string;
    name: string;
    description: string;
    storeLinks: { ios?: string; android?: string } | null;
    writes: { name: string; variables: string[] }[];
    connection: null | {
        keyId: string;
        connectedAt: string;
        lastUsedAt: string | null;
        readable: string[];
        events: { action: string; tracker: string | null; date: string | null; at: string }[];
    };
}

const ACTION_WORDS: Record<string, string> = {
    read: 'settings.connectedApps.action.read',
    write: 'settings.connectedApps.action.write',
    delete: 'settings.connectedApps.action.delete',
    connect: 'settings.connectedApps.action.connect',
    disconnect: 'settings.connectedApps.action.disconnect',
};

/** Copy that belongs to the registry rather than to the person's own data. */
const APP_DESCRIPTION_KEYS: Record<string, string> = {
    'advanced-dual-n-back': 'settings.connectedApps.app.advanced-dual-n-back.description',
};
const WRITE_LABELS: Record<string, string> = {
    'Working memory (Advanced Dual N-Back)':
        'settings.connectedApps.app.advanced-dual-n-back.tracker',
};
const VARIABLE_LABELS: Record<string, string> = {
    Sensitivity: 'settings.connectedApps.app.advanced-dual-n-back.variable.dprime',
    Level: 'settings.connectedApps.app.advanced-dual-n-back.variable.level',
    Span: 'settings.connectedApps.app.advanced-dual-n-back.variable.span',
};

function translated(t: Translate, key: string | undefined, fallback: string) {
    if (!key) return fallback;
    const value = t(key);
    return value === key ? fallback : value;
}

/**
 * Settings → Connected apps (`docs/CONNECTED-APPS.md`, "In the product").
 *
 * Each app shows what it writes, what it may read, when it last synced and what its key last
 * did — and can be disconnected in one tap, which revokes the key immediately.
 */
export function ConnectedAppsSection() {
    const t = useT();
    const { data, isLoading, mutate } = useSWR<{ apps: ConnectedAppView[] }>('/api/connected-apps', fetcher);
    const [busy, setBusy] = React.useState<string | null>(null);
    const [message, setMessage] = React.useState<string | null>(null);

    const disconnect = async (app: ConnectedAppView) => {
        if (!app.connection) return;
        if (!confirm(t('settings.connectedApps.disconnectConfirm', { name: app.name }))) return;
        setBusy(app.id);
        setMessage(null);
        try {
            const response = await fetch(`/api/user/api-keys/${app.connection.keyId}`, { method: 'DELETE' });
            if (!response.ok) throw new Error();
            setMessage(t('settings.connectedApps.disconnected', { name: app.name }));
            await mutate();
        } catch {
            setMessage(t('settings.connectedApps.disconnectError', { name: app.name }));
        } finally {
            setBusy(null);
        }
    };

    if (isLoading) {
        return (
            <div className="flex justify-center py-8">
                <LoaderCircle className="h-5 w-5 animate-spin text-[var(--text-tertiary)]" />
            </div>
        );
    }

    const apps = data?.apps ?? [];
    if (apps.length === 0) return null;

    return (
        <div className="space-y-3">
            {apps.map((app) => (
                <Card key={app.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h3 className="font-semibold text-[var(--text-primary)]">{app.name}</h3>
                            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                                {translated(t, APP_DESCRIPTION_KEYS[app.id], app.description)}
                            </p>
                        </div>
                        <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${app.connection
                                ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]'
                                : 'bg-[var(--color-bg-subtle)] text-[var(--text-tertiary)]'}`}
                        >
                            {app.connection ? t('settings.connectedApps.connected') : t('settings.connectedApps.notConnected')}
                        </span>
                    </div>

                    <div className="grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                            <p className="label-mono text-[var(--text-tertiary)]">{t('settings.connectedApps.writes')}</p>
                            {app.writes.map((tracker) => (
                                <p key={tracker.name} className="text-[var(--text-primary)]">
                                    {translated(t, WRITE_LABELS[tracker.name], tracker.name)}
                                    <span className="block text-xs text-[var(--text-tertiary)]">{tracker.variables.map((variable) => translated(t, VARIABLE_LABELS[variable], variable)).join(', ')}</span>
                                </p>
                            ))}
                        </div>
                        <div>
                            <p className="label-mono text-[var(--text-tertiary)]">{t('settings.connectedApps.mayRead')}</p>
                            {app.connection ? (
                                app.connection.readable.length > 0 ? (
                                    <ul className="text-[var(--text-primary)]">
                                        {app.connection.readable.map((name) => <li key={name}>{name}</li>)}
                                    </ul>
                                ) : (
                                    <p className="text-[var(--text-secondary)]">{t('settings.connectedApps.nothingShared')}</p>
                                )
                            ) : (
                                <p className="text-[var(--text-secondary)]">{t('settings.connectedApps.chooseWhenConnect')}</p>
                            )}
                        </div>
                    </div>

                    {app.connection && (
                        <div className="space-y-1 border-t border-[var(--color-border)] pt-3">
                            <p className="text-xs text-[var(--text-tertiary)]">
                                {app.connection.lastUsedAt
                                    ? t('settings.connectedApps.lastSynced', { date: new Date(app.connection.lastUsedAt).toLocaleString() })
                                    : t('settings.connectedApps.connectedNothingSynced')}
                            </p>
                            {app.connection.events.length > 0 && (
                                <ul className="space-y-0.5 text-xs text-[var(--text-secondary)]">
                                    {app.connection.events.slice(0, 5).map((event, index) => (
                                        <li key={index}>
                                            {new Date(event.at).toLocaleDateString()} · {ACTION_WORDS[event.action] ? t(ACTION_WORDS[event.action]) : event.action}
                                            {event.tracker ? ` · ${event.tracker}` : ''}
                                            {event.date ? ` · ${event.date}` : ''}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                        {app.connection ? (
                            <Button variant="secondary" size="sm" onClick={() => disconnect(app)} disabled={busy === app.id}>
                                {busy === app.id ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Unplug className="mr-2 h-4 w-4" />}
                                {t('settings.connectedApps.disconnect')}
                            </Button>
                        ) : (
                            <p className="text-xs text-[var(--text-tertiary)]">
                                {t('settings.connectedApps.connectHint')}
                            </p>
                        )}
                        {app.storeLinks?.ios && (
                            <a className="text-xs underline underline-offset-4 text-[var(--text-secondary)]" href={app.storeLinks.ios} target="_blank" rel="noreferrer">App Store</a>
                        )}
                        {app.storeLinks?.android && (
                            <a className="text-xs underline underline-offset-4 text-[var(--text-secondary)]" href={app.storeLinks.android} target="_blank" rel="noreferrer">Google Play</a>
                        )}
                    </div>
                </Card>
            ))}
            {message && <p role="status" className="text-sm text-[var(--text-secondary)]">{message}</p>}
            <p className="flex items-start gap-2 px-1 text-xs text-[var(--text-tertiary)]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {t('settings.connectedApps.footer')}
            </p>
        </div>
    );
}
