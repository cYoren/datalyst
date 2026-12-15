import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button-variants';

export default function NotFound() {
    return (
        <main className="safe-area-page mx-auto flex min-h-[70dvh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--color-accent)]">
                404 · Uncharted data point
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-[var(--text-primary)]">
                Nothing logged at this address.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                Even our correlations couldn&apos;t link this URL to a real page. It may have moved, or it was an outlier from the start.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href="/dashboard" className={buttonVariants({ variant: 'default' })}>
                    Back to dashboard
                </Link>
                <Link href="/" className={buttonVariants({ variant: 'outline' })}>
                    Open home
                </Link>
            </div>
        </main>
    );
}
