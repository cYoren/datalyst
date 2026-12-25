'use client';

import { useEffect, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { TrackedLink } from '@/components/analytics/TrackedLink';
import { buttonVariants } from '@/components/ui/button-variants';
import { useT } from '@/i18n/client';
import { useOrigin } from '@/lib/useOrigin';
import { cn } from '@/lib/utils';

interface ShareCtaProps {
    /** Same-site path of the shared page, for example `/share/card/<token>`. */
    path: string;
    shareTitle: string;
    shareText: string;
    /** Pro owners can hide the Datalyst signup watermark while keeping the share button. */
    showSignup?: boolean;
    className?: string;
}

/**
 * The reader-facing action block on a public share page: a signup CTA for the visitor and
 * a share button that uses the web share sheet when the browser has one, or copies the link.
 */
export function ShareCta({ path, shareTitle, shareText, showSignup = true, className }: ShareCtaProps) {
    const t = useT();
    const origin = useOrigin();
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 2000);
        return () => clearTimeout(timer);
    }, [copied]);

    const copy = async (url: string) => {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setError('');
    };

    const share = async () => {
        const url = `${origin}${path}`;
        setError('');
        try {
            if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                try {
                    await navigator.share({ title: shareTitle, text: shareText, url });
                    return;
                } catch (cause) {
                    if (cause instanceof DOMException && cause.name === 'AbortError') return;
                }
            }
            await copy(url);
        } catch {
            setError(t('share.cta.copyError'));
        }
    };

    return (
        <div className={cn('flex flex-col items-center gap-3', className)}>
            <div className="flex flex-wrap items-center justify-center gap-3">
                {showSignup && (
                    <TrackedLink
                        href="/register"
                        event="signup_click"
                        properties={{ location: 'share' }}
                        className={buttonVariants({ variant: 'default' })}
                    >
                        {t('share.cta.trackFree')}
                    </TrackedLink>
                )}
                <button
                    type="button"
                    onClick={() => void share()}
                    className={buttonVariants({ variant: 'outline' })}
                >
                    {copied ? <Check className="h-4 w-4" aria-hidden /> : <Share2 className="h-4 w-4" aria-hidden />}
                    {copied ? t('share.cta.copied') : t('share.cta.share')}
                </button>
            </div>
            <p role="status" aria-live="polite" className={error ? 'text-xs text-[var(--color-error)]' : 'sr-only'}>
                {error || (copied ? t('share.cta.copied') : '')}
            </p>
        </div>
    );
}
