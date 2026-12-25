'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AiInsightsPanel } from '@/components/insights/AiInsightsPanel';
import { useUser } from '@/lib/hooks';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { createClient } from '@/lib/supabase/client';
import { clearLocalAccountData } from '@/lib/accountLocalData';
import { ReminderControl } from '@/components/ui/ReminderControl';
import { HealthImportControl } from '@/components/ui/HealthImportControl';
import { clearWidget } from '@/lib/widget';
import { ApiKeysCard } from '@/components/settings/ApiKeysCard';
import { ConnectedAppsSection } from '@/components/settings/ConnectedAppsSection';
import { CloudCard } from '@/components/settings/CloudCard';
import { ConnectAiCard } from '@/components/settings/ConnectAiCard';
import { DataInventoryCard } from '@/components/settings/DataInventoryCard';
import { ShareCardsPanel } from '@/components/share/ShareCardsPanel';
import { LanguageCard } from '@/components/settings/LanguageCard';
import { ServerConfigCard } from '@/components/settings/ServerConfigCard';
import { AiConsentToggle } from '@/components/settings/AiConsentToggle';
import { AnalyticsToggle } from '@/components/settings/AnalyticsToggle';
import { track } from '@/lib/posthog';
import { useT } from '@/i18n/client';
import { redactPendingDoses, signalPendingDoseRedaction } from '@/lib/pending-dose-storage';

const TIMEZONES = ['UTC', 'America/Sao_Paulo', 'Europe/Lisbon', 'Europe/London', 'America/New_York'];
const LOCALES = ['en-US', 'pt-BR', 'es-ES'];

export default function SettingsPage() {
    const t = useT();
    const router = useRouter();
    const { user, isLoading, refresh } = useUser();
    const [profile, setProfile] = useState({
        name: '',
        timezone: 'UTC',
        locale: 'en-US',
        theme: 'SYSTEM',
        healthDataConsent: false,
    });
    const [saving, setSaving] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [importing, setImporting] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [archiveConfirm, setArchiveConfirm] = useState(false);
    const [archiving, setArchiving] = useState(false);
    const [message, setMessage] = useState('');

    // Copy the profile into the form whenever `user` changes (adjusted during render, not in an effect).
    const [syncedUser, setSyncedUser] = useState<typeof user>();
    if (syncedUser !== user) {
        setSyncedUser(user);
        if (user?.profile) {
            setProfile({
                name: user.profile.name || '',
                timezone: user.profile.timezone || 'UTC',
                locale: user.profile.locale || 'en-US',
                theme: user.profile.theme || 'SYSTEM',
                healthDataConsent: !!user.profile.healthDataConsent,
            });
        }
    }

    const handleSave = async () => {
        setSaving(true);
        setMessage('');
        try {
            const res = await fetch('/api/user', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: profile.name,
                    timezone: profile.timezone,
                    locale: profile.locale,
                    theme: profile.theme,
                    healthDataConsent: profile.healthDataConsent,
                }),
            });

            if (!res.ok) {
                throw new Error('Failed to update profile');
            }
            if (profile.theme === 'SYSTEM') delete document.documentElement.dataset.theme;
            else document.documentElement.dataset.theme = profile.theme;

            if (!profile.healthDataConsent) {
                try { if (user?.id) redactPendingDoses(sessionStorage, user.id); } catch { /* Browser storage may be unavailable. */ }
                if (user?.id) signalPendingDoseRedaction(user.id);
            }
            setMessage(t('settings.profile.updated'));
            await refresh();
            router.refresh();
        } catch {
            setMessage(t('settings.profile.saveError'));
        } finally {
            setSaving(false);
        }
    };

    const handleExport = async () => {
        setExporting(true);
        setMessage('');
        try {
            const res = await fetch('/api/user/export');
            if (!res.ok) {
                throw new Error('Export failed');
            }
            track('export_started', { format: 'json' });

            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const contentDisposition = res.headers.get('content-disposition') || '';
            const match = contentDisposition.match(/filename="(.+)"/);
            const filename = match?.[1] || 'datalyst-export.json';

            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch {
            setMessage(t('settings.export.error'));
        } finally {
            setExporting(false);
        }
    };

    const handleImport = async (file: File | undefined) => {
        if (!file) return;
        setImporting(true);
        setMessage('');
        try {
            const res = await fetch('/api/user/import', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: await file.text(),
            });
            const payload = await res.json().catch(() => null);
            if (!res.ok) throw new Error(payload?.error === 'consent_required' ? t('medications.consent') : t('settings.export.importError'));
            setMessage(t('settings.export.imported', {
                trackers: payload.trackers,
                entries: payload.entries,
                medications: payload.medications ?? 0,
            }));
        } catch (error: unknown) {
            setMessage(error instanceof Error ? error.message : t('settings.export.importError'));
        } finally {
            setImporting(false);
        }
    };

    const handleDeleteAccount = async () => {
        if (deleteConfirm !== 'DELETE') {
            setMessage(t('settings.delete.typeConfirm'));
            return;
        }

        setDeleting(true);
        setMessage('');
        // Capture the account before sign-out clears the session: local cleanup is
        // keyed by it, and it must never run for a different account.
        const accountId = typeof user?.id === 'string' ? user.id : null;
        if (!accountId) {
            setMessage(t('settings.delete.verifyError'));
            return;
        }
        try {
            const res = await fetch('/api/user', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ confirm: deleteConfirm }),
            });

            if (!res.ok) {
                const payload = await res.json().catch(() => null);
                throw new Error(payload?.error || t('settings.delete.failed'));
            }

            const supabase = createClient();
            try {
                await supabase.auth.signOut();
            } catch {
                // The server already deleted the account. Continue local cleanup.
            }
            // The account is gone; so is anything this device kept for it. A local
            // storage failure must never report the server-side deletion as failed.
            try {
                await clearLocalAccountData(accountId);
            } catch {
                // Best effort: the account no longer exists either way.
            }
            // Last, so no in-flight dashboard fetch refills the home screen widget.
            try {
                await clearWidget();
            } catch {
                // Cleanup is best effort after the server confirmed deletion.
            }
            // A full navigation on purpose: after deleting the account every cached value in
            // this tab is about a person who no longer exists.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.href = '/';
        } catch (error: unknown) {
            setMessage(error instanceof Error ? error.message : t('settings.delete.error'));
        } finally {
            setDeleting(false);
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-6 pb-20">
                <div className="h-8 w-48 rounded bg-[var(--color-bg-subtle)]" />
                <div className="h-40 rounded-[var(--radius-card)] bg-[var(--color-bg-card)]" />
                <div className="h-40 rounded-[var(--radius-card)] bg-[var(--color-bg-card)]" />
            </div>
        );
    }

    if (!user) {
        return (
            <div className="py-12 text-center text-[var(--text-tertiary)]">
                {t('settings.signedOut')}
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-20">
            <header className="space-y-2">
                <h1 className="text-3xl sm:text-[2.6rem] leading-[1.05] font-semibold text-[var(--text-primary)]">{t('settings.title')}</h1>
                <p className="text-[var(--text-secondary)]">
                    {t('settings.subtitle')}
                </p>
                {message && (
                    <p className="text-sm text-[var(--text-secondary)]">{message}</p>
                )}
            </header>

            <Card className="p-6 space-y-5 paper-lift">
                <div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.profile.title')}</h2>
                    <p className="text-sm text-[var(--text-tertiary)]">
                        {t('settings.profile.description')}
                    </p>
                </div>
                <div className="space-y-4">
                    <Input
                        label={t('settings.profile.name')}
                        value={profile.name}
                        onChange={(event) => setProfile(prev => ({ ...prev, name: event.target.value }))}
                        placeholder={t('settings.profile.namePlaceholder')}
                    />
                    <Input
                        label={t('settings.profile.email')}
                        value={user.email || ''}
                        readOnly
                    />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <label className="label-mono block space-y-2">
                            <span>{t('settings.profile.theme')}</span>
                            <select
                                className="h-11 w-full rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3 text-sm text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
                                value={profile.theme}
                                onChange={(event) => setProfile(prev => ({ ...prev, theme: event.target.value }))}
                            >
                                <option value="SYSTEM">{t('settings.profile.themeSystem')}</option>
                                <option value="LIGHT">{t('settings.profile.themeLight')}</option>
                                <option value="DARK">{t('settings.profile.themeDark')}</option>
                            </select>
                        </label>
                        <label className="label-mono block space-y-2">
                            <span>{t('settings.profile.timezone')}</span>
                            <select
                                className="h-11 w-full rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3 text-sm text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
                                value={profile.timezone}
                                onChange={(event) => setProfile(prev => ({ ...prev, timezone: event.target.value }))}
                            >
                                {TIMEZONES.map((zone) => (
                                    <option key={zone} value={zone}>{zone}</option>
                                ))}
                            </select>
                        </label>
                        <label className="label-mono block space-y-2">
                            <span>{t('settings.profile.locale')}</span>
                            <select
                                className="h-11 w-full rounded-[var(--radius-card)] border border-[var(--color-control-border)] bg-[var(--color-bg-card)] px-3 text-sm text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
                                value={profile.locale}
                                onChange={(event) => setProfile(prev => ({ ...prev, locale: event.target.value }))}
                            >
                                {LOCALES.map((locale) => (
                                    <option key={locale} value={locale}>{locale}</option>
                                ))}
                            </select>
                        </label>
                    </div>
                    <div>
                        <Button onClick={handleSave} isLoading={saving}>
                            {t('settings.profile.save')}
                        </Button>
                    </div>
                </div>
            </Card>

            <LanguageCard />

            <ServerConfigCard />

            <div className="mt-6">
                <ReminderControl />
            </div>

            <div className="mt-6">
                <HealthImportControl />
            </div>

            <details className="group rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-bg-card)]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold text-[var(--text-primary)] [&::-webkit-details-marker]:hidden">
                    {t('settings.advanced.title')}
                    <span className="text-sm font-normal text-[var(--text-tertiary)] transition-transform group-open:rotate-180" aria-hidden="true">⌄</span>
                </summary>
                <div className="space-y-6 border-t border-[var(--color-border)] p-5">
                    <ConnectAiCard />
                    <Card className="space-y-4 p-6">
                        <div>
                            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.connectedApps.title')}</h2>
                            <p className="text-sm text-[var(--text-tertiary)]">
                                {t('settings.connectedApps.description')}
                            </p>
                        </div>
                        <ConnectedAppsSection />
                    </Card>
                    <ApiKeysCard />
                </div>
            </details>

            <Card className="p-6 space-y-4 paper-lift mt-6">
                <div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.privacy.title')}</h2>
                    <p className="text-sm text-[var(--text-tertiary)]">
                        {t('settings.privacy.description')}
                    </p>
                </div>
                <label className="flex items-start gap-3 text-sm text-[var(--text-secondary)]">
                    <input
                        type="checkbox"
                        className="mt-1 h-11 w-11 rounded border-[var(--color-control-border)] accent-[var(--color-accent)]"
                        checked={profile.healthDataConsent}
                        onChange={(event) => setProfile(prev => ({ ...prev, healthDataConsent: event.target.checked }))}
                    />
                    <span>
                        {t('settings.privacy.healthConsent')}
                    </span>
                </label>
                <AiConsentToggle />
                <AnalyticsToggle />
                <Button variant="outline" onClick={handleSave} isLoading={saving}>
                    {t('settings.privacy.save')}
                </Button>
                <DataInventoryCard />
            </Card>

            <ShareCardsPanel />

            <AiInsightsPanel />

            <Card className="p-6 space-y-4 paper-lift mt-6">
                <div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.export.title')}</h2>
                    <p className="text-sm text-[var(--text-tertiary)]">
                        {t('settings.export.description')}
                    </p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <Button variant="outline" onClick={handleExport} isLoading={exporting}>
                        {t('settings.export.download')}
                    </Button>
                    <label className={buttonVariants({ variant: 'outline', className: 'cursor-pointer' })}>
                            {importing ? t('settings.export.importing') : t('settings.export.importLabel')}
                            <input
                                type="file"
                                accept="application/json,.json"
                                className="sr-only"
                                disabled={importing}
                                onChange={(event) => { void handleImport(event.target.files?.[0]); event.target.value = ''; }}
                            />
                    </label>
                </div>
            </Card>

            <CloudCard onExport={handleExport} />

            <Card className="p-6 space-y-4 paper-lift mt-6">
                <div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.archive.title')}</h2>
                    <p className="text-sm text-[var(--text-tertiary)]">
                        {t('settings.archive.description')}
                    </p>
                </div>
                {archiveConfirm ? (
                    <div className="flex gap-3">
                        <Button
                            variant="destructive"
                            isLoading={archiving}
                            onClick={async () => {
                                // Soft archive, one tracker at a time. The old dashboard
                                // button called DELETE /api/demo/setup, which erased entries.
                                setArchiving(true);
                                let ok = false;
                                try {
                                    const res = await fetch('/api/habits');
                                    const habits: { id: string }[] = res.ok ? await res.json() : [];
                                    const results = await Promise.all(habits.map((h) => fetch(`/api/habits/${h.id}`, { method: 'DELETE' })));
                                    ok = res.ok && results.every((r) => r.ok);
                                } catch { /* reported below */ }
                                setArchiving(false);
                                setArchiveConfirm(false);
                                setMessage(ok ? t('settings.archive.done') : t('settings.archive.partial'));
                            }}
                        >
                            {t('settings.archive.confirm')}
                        </Button>
                        <Button variant="outline" onClick={() => setArchiveConfirm(false)}>{t('common.actions.cancel')}</Button>
                    </div>
                ) : (
                    <Button variant="outline" onClick={() => setArchiveConfirm(true)}>{t('settings.archive.action')}</Button>
                )}
            </Card>

            <Card className="p-6 space-y-4 paper-lift  border border-[var(--color-coral)]/40 mt-6">
                <div>
                    <h2 className="text-lg font-semibold text-[var(--color-coral)]">{t('settings.delete.title')}</h2>
                    <p className="text-sm text-[var(--text-tertiary)]">
                        {t('settings.delete.description')}
                    </p>
                </div>
                <Input
                    label={t('settings.delete.confirmLabel')}
                    value={deleteConfirm}
                    onChange={(event) => setDeleteConfirm(event.target.value)}
                    placeholder="DELETE"
                />
                <Button variant="destructive" onClick={handleDeleteAccount} isLoading={deleting}>
                    {t('settings.delete.action')}
                </Button>
            </Card>
        </div>
    );
}
