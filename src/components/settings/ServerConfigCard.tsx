'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n/client';

type ServerConfigPlugin = {
  get: () => Promise<{ url?: string; custom?: boolean }>;
  openSetup: () => Promise<void>;
  clear: () => Promise<void>;
};

/**
 * F-Droid Android build only (docs/FDROID.md). The open-source app opens the free Datalyst
 * Cloud by default; this card in Settings lets its user switch to their own self-hosted server
 * (opens the bundled setup screen) or back to Cloud. Renders nothing in a browser, on iOS, or in
 * the Play build, which has no ServerConfig plugin.
 */
export function ServerConfigCard() {
  const t = useT();
  const [server, setServer] = useState<{ custom: boolean; url: string } | null>(null);
  const [busy, setBusy] = useState<'setup' | 'cloud' | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { Capacitor, registerPlugin } = await import('@capacitor/core');
        if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('ServerConfig')) return;
        const result = await registerPlugin<ServerConfigPlugin>('ServerConfig').get();
        if (!cancelled) {
          setServer({ custom: Boolean(result?.custom && result.url), url: result?.url ?? '' });
        }
      } catch {
        /* another shell or not native: the card stays hidden */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!server) return null;

  const run = async (action: 'setup' | 'cloud') => {
    setBusy(action);
    try {
      const { registerPlugin } = await import('@capacitor/core');
      const plugin = registerPlugin<ServerConfigPlugin>('ServerConfig');
      if (action === 'setup') {
        // Native shows the bundled setup screen; it prefills a saved custom server.
        await plugin.openSetup();
      } else {
        // Native forgets the custom server and restarts on the free Datalyst Cloud.
        await plugin.clear();
      }
    } catch {
      setBusy(null);
    }
  };

  return (
    <Card className="mt-6 space-y-4 p-6 paper-lift">
      <div>
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.server.title')}</h2>
        <p className="mt-1 break-words text-sm text-[var(--text-secondary)]">
          {server.custom
            ? t('settings.server.description', { url: server.url })
            : t('settings.server.cloudDescription')}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => run('setup')} isLoading={busy === 'setup'}>
          {busy === 'setup'
            ? t('settings.server.changing')
            : server.custom
              ? t('settings.server.change')
              : t('settings.server.useOwn')}
        </Button>
        {server.custom && (
          <Button variant="ghost" onClick={() => run('cloud')} isLoading={busy === 'cloud'}>
            {t('settings.server.useCloud')}
          </Button>
        )}
      </div>
    </Card>
  );
}
