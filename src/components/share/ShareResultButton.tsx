'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useOptionalToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/client';
import { useOrigin } from '@/lib/useOrigin';
import type { ShareCardKind } from '@/lib/share-card';

interface ShareResultButtonProps {
    kind: ShareCardKind;
    /** Only applied to correlation cards. Never stores names unless this is true. */
    includeNames?: boolean;
    variant?: 'default' | 'outline' | 'secondary' | 'ghost';
    className?: string;
    showStatus?: boolean;
}

/**
 * Creates a privacy-safe card for the signed-in owner and opens the share sheet, or copies
 * the link when the browser has no share sheet. Nothing about the finding is blocked: an
 * error becomes a short status line.
 */
export function ShareResultButton({
    kind,
    includeNames = false,
    variant = 'outline',
    className,
    showStatus = true,
}: ShareResultButtonProps) {
    const t = useT();
    const origin = useOrigin();
    const toast = useOptionalToast();
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState('');

    const share = async () => {
        setBusy(true);
        setStatus('');
        try {
            const response = await fetch('/api/share/cards', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kind, includeNames }),
            });
            const body = await response.json().catch(() => null) as { token?: string } | null;
            if (response.status === 409) {
                setStatus(t('share.create.unavailable'));
                return;
            }
            if (!response.ok || !body?.token) {
                setStatus(t('share.create.error'));
                return;
            }

            const url = `${origin}/share/card/${body.token}`;
            const title = kind === 'correlation'
                ? t('share.card.share.correlationTitle')
                : t('share.card.share.streakTitle');

            if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                try {
                    await navigator.share({ title, url });
                    setStatus(t('share.create.shared'));
                    return;
                } catch (cause) {
                    if (cause instanceof DOMException && cause.name === 'AbortError') return;
                }
            }

            try {
                await navigator.clipboard.writeText(url);
                setStatus(t('share.create.copied'));
                toast?.info(t('share.create.copied'));
            } catch {
                setStatus(t('share.create.error'));
            }
        } catch {
            setStatus(t('share.create.error'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <span className="inline-flex flex-col items-center gap-1">
            <Button
                type="button"
                variant={variant}
                size="sm"
                className={className}
                disabled={busy}
                onClick={() => void share()}
            >
                <Share2 className="h-4 w-4" aria-hidden />
                {busy ? t('share.create.busy') : t(kind === 'correlation' ? 'share.create.correlation' : 'share.create.streak')}
            </Button>
            <span
                role="status"
                aria-live="polite"
                className={showStatus && status ? 'text-xs text-[var(--text-secondary)]' : 'sr-only'}
            >
                {status}
            </span>
        </span>
    );
}
