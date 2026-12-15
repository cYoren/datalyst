'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { LoaderCircle, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { track } from '@/lib/posthog';
import { useT } from '@/i18n/client';

interface Props {
    app: {
        id: string;
        name: string;
        description: string;
        writes: { name: string; variables: { name: string; unit: string | null; measured: boolean }[] }[];
    };
    request: { redirectUri: string; codeChallenge: string; state: string };
    variables: { id: string; name: string; unit: string | null; habitName: string }[];
    cloud: boolean;
}

/**
 * The connect screen. One screen, two lists: what the app will write, and what it may read —
 * nothing ticked until the person ticks it.
 */
export function ConnectScreen({ app, request, variables, cloud }: Props) {
    const t = useT();
    const [readable, setReadable] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const toggle = (id: string) => {
        setReadable((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
    };

    const approve = async (grantAll: boolean) => {
        setBusy(true);
        setError(null);
        const genericError = t('connect.error.generic');
        try {
            const response = await fetch('/api/connect/authorize', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    app: app.id,
                    redirect_uri: request.redirectUri,
                    code_challenge: request.codeChallenge,
                    state: request.state,
                    readableSubvariableIds: grantAll ? variables.map((variable) => variable.id) : readable,
                }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data?.error?.message || genericError);
            // The registry id only, never what the app may read or what it wrote.
            track('connected_app_linked', { app_id: app.id }, { instant: true });
            // Back to the app, with a one-time code. Same tab: this is a system-browser flow.
            window.location.href = data.redirectTo;
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : genericError);
            setBusy(false);
        }
    };

    return (
        <div className="space-y-6">
            <header className="space-y-2">
                <p className="label-mono text-[var(--text-tertiary)]">{t('connect.kicker')}</p>
                <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)]">{app.name}</h1>
                <p className="text-[var(--text-secondary)]">{app.description}</p>
            </header>

            <Card className="p-5 space-y-3">
                <h2 className="font-semibold text-[var(--text-primary)]">{t('connect.write.title')}</h2>
                {app.writes.map((tracker) => (
                    <div key={tracker.name} className="space-y-1">
                        <p className="text-sm text-[var(--text-primary)]">{tracker.name}</p>
                        <p className="text-xs text-[var(--text-tertiary)]">
                            {tracker.variables
                                .map((variable) => `${variable.name}${variable.unit ? ` (${variable.unit})` : ''}${variable.measured ? ` · ${t('connect.write.measured')}` : ''}`)
                                .join(', ')}
                        </p>
                    </div>
                ))}
                <p className="text-xs text-[var(--text-tertiary)]">
                    {t('connect.write.note')}
                </p>
            </Card>

            <Card className="p-5 space-y-3">
                <h2 className="font-semibold text-[var(--text-primary)]">{t('connect.read.title')}</h2>
                <p className="text-sm text-[var(--text-secondary)]">
                    {t('connect.read.body')}
                </p>
                {variables.length === 0 ? (
                    <p className="text-sm text-[var(--text-tertiary)]">{t('connect.read.empty')}</p>
                ) : (
                    <ul className="max-h-72 space-y-1 overflow-y-auto">
                        {variables.map((variable) => (
                            <li key={variable.id}>
                                <label className="flex min-h-11 items-center gap-3 text-sm text-[var(--text-primary)]">
                                    <input
                                        type="checkbox"
                                        className="h-5 w-5 shrink-0 rounded border-[var(--color-control-border)] accent-[var(--color-accent)]"
                                        checked={readable.includes(variable.id)}
                                        onChange={() => toggle(variable.id)}
                                    />
                                    <span className="min-w-0">
                                        {variable.name}
                                        {variable.unit ? <span className="text-[var(--text-tertiary)]"> · {variable.unit}</span> : null}
                                        <span className="block text-xs text-[var(--text-tertiary)]">{variable.habitName}</span>
                                    </span>
                                </label>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            <Card className="p-5 space-y-2">
                <h2 className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--color-accent)]" /> {t('connect.never.title')}
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">
                    {t('connect.never.body')}
                </p>
                {cloud && (
                    <p className="text-xs text-[var(--text-tertiary)]">
                        {t('connect.never.cloud', { app: app.name })}
                    </p>
                )}
            </Card>

            {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}

            <div className="space-y-2">
                <Button onClick={() => approve(false)} disabled={busy} className="w-full" size="lg">
                    {busy ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> {t('connect.actions.connecting')}</> : t('connect.actions.approve')}
                </Button>
                {variables.length > 0 && readable.length < variables.length && (
                    <Button variant="ghost" onClick={() => approve(true)} disabled={busy} className="w-full" size="sm">
                        {t('connect.actions.shareAll')}
                    </Button>
                )}
                <p className="text-center text-xs text-[var(--text-tertiary)]">
                    {t('connect.footer.disconnect', { app: app.name })}{' '}
                    <Link href="/settings" className="underline underline-offset-4">
                        {t('connect.footer.settingsLink')} <ArrowUpRight className="inline h-3 w-3" />
                    </Link>
                </p>
            </div>
        </div>
    );
}
