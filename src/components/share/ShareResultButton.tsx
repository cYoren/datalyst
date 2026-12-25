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
 * the link when the browser has no share sheet. The card is always shown with its own Copy
 * and Share actions after creation, so a lost user activation or a clipboard failure never
 * hides the link that already exists.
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
    const [createdUrl, setCreatedUrl] = useState('');
    const inputKey = `${kind}:${includeNames}`;
    const [syncedInput, setSyncedInput] = useState(inputKey);
    if (syncedInput !== inputKey) {
        setSyncedInput(inputKey);
        setCreatedUrl('');
        setStatus('');
    }

    const titleFor = () => (kind === 'correlation'
        ? t('share.card.share.correlationTitle')
        : t('share.card.share.streakTitle'));

    const copyUrl = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            setStatus(t('share.create.copied'));
            toast?.info(t('share.create.copied'));
        } catch {
            setStatus(t('share.create.copyError'));
        }
    };

    const shareUrl = async (url: string) => {
        setStatus('');
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            try {
                await navigator.share({ title: titleFor(), url });
                setStatus(t('share.create.shared'));
            } catch (cause) {
                if (cause instanceof DOMException && cause.name === 'AbortError') return;
                setStatus(t('share.create.shareError'));
            }
            return;
        }
        await copyUrl(url);
    };

    const create = async () => {
        setBusy(true);
        setStatus('');
        setCreatedUrl('');
        try {
            const response = await fetch('/api/share/cards', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kind, includeNames }),
            });
            const body = await response.json().catch(() => null) as { token?: string; error?: string } | null;
            if (response.status === 429) {
                setStatus(t('share.create.rateLimited'));
                return;
            }
            if (response.status === 409) {
                setStatus(body?.error === 'too_many' ? t('share.create.tooMany') : t('share.create.unavailable'));
                return;
            }
            if (!response.ok || !body?.token) {
                setStatus(t('share.create.error'));
                return;
            }

            const url = `${origin}/share/card/${body.token}`;
            setCreatedUrl(url);
            await shareUrl(url);
        } catch {
            setStatus(t('share.create.error'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <span className="inline-flex flex-col items-center gap-2">
            <Button
                type="button"
                variant={variant}
                size="sm"
                className={className}
                disabled={busy}
                onClick={() => void create()}
            >
                <Share2 className="h-4 w-4" aria-hidden />
                {busy ? t('share.create.busy') : t(kind === 'correlation' ? 'share.create.correlation' : 'share.create.streak')}
            </Button>
            {createdUrl && (
                <span className="flex w-full max-w-sm flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] p-3">
                    <code className="block select-all break-all text-xs text-[var(--text-primary)]">{createdUrl}</code>
                    <span className="flex flex-wrap items-center justify-center gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => void copyUrl(createdUrl)}>
                            {t('share.create.copyLink')}
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => void shareUrl(createdUrl)}>
                            {t('share.cta.share')}
                        </Button>
                    </span>
                </span>
            )}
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
