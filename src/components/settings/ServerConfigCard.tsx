'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n/client';

type ServerConfigPlugin = {
  get: () => Promise<{ url?: string }>;
  clear: () => Promise<void>;
};

/**
 * F-Droid Android build only (docs/FDROID.md): shows which self-hosted server the shell is
 * connected to and returns to the setup screen to enter another address. Renders nothing in a
 * browser, on iOS, or in the Play build, which has no ServerConfig plugin.
 */
export function ServerConfigCard() {
  const t = useT();
  const [server, setServer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { Capacitor, registerPlugin } = await import('@capacitor/core');
        if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('ServerConfig')) return;
        const result = await registerPlugin<ServerConfigPlugin>('ServerConfig').get();
        if (!cancelled && result?.url) setServer(result.url);
      } catch {
        /* another shell or not native: the card stays hidden */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!server) return null;

  const change = async () => {
    setBusy(true);
    try {
      const { registerPlugin } = await import('@capacitor/core');
      // Native clears the saved origin and restarts at the bundled setup screen.
      await registerPlugin<ServerConfigPlugin>('ServerConfig').clear();
    } catch {
      setBusy(false);
    }
  };

  return (
    <Card className="mt-6 space-y-4 p-6 paper-lift">
      <div>
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.server.title')}</h2>
        <p className="mt-1 break-words text-sm text-[var(--text-secondary)]">
          {t('settings.server.description', { url: server })}
        </p>
      </div>
      <Button variant="secondary" onClick={change} isLoading={busy}>
        {busy ? t('settings.server.changing') : t('settings.server.change')}
      </Button>
    </Card>
  );
}
