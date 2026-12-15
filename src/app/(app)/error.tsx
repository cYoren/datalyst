'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { TriangleAlert, RefreshCw } from 'lucide-react';
import { useT } from '@/i18n/client';

export default function Error({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const t = useT();

    useEffect(() => {
        // Log the error to an error reporting service
        console.error('App Error:', error);
    }, [error]);

    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center animate-fade-in">
            <div className="h-20 w-20 rounded-full bg-[var(--color-coral)]/10 text-[var(--color-coral)] flex items-center justify-center mb-6">
                <TriangleAlert className="h-10 w-10" />
            </div>
            <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-2">{t('misc.error.title')}</h2>
            <p className="text-[var(--text-secondary)] mb-8 max-w-md mx-auto">
                {t('misc.error.body')}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs">
                <Button
                    onClick={() => reset()}
                    className="flex-1 gap-2"
                >
                    <RefreshCw className="h-4 w-4" />
                    {t('misc.error.retry')}
                </Button>
                <Button
                    variant="outline"
                    onClick={() => window.location.href = '/dashboard'}
                >
                    {t('misc.error.dashboard')}
                </Button>
            </div>
        </div>
    );
}
