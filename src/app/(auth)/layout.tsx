import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';

// Keep sign-in and password recovery out of search. Crawlers must be able to
// fetch these pages to read noindex; do not block them in robots.txt.
export const metadata: Metadata = {
    robots: { index: false, follow: true },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-dvh bg-[var(--color-bg-page)] pt-[calc(3.5rem+env(safe-area-inset-top))] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
            <div
                aria-hidden="true"
                data-safe-area-top-shield
                className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[env(safe-area-inset-top)] bg-[var(--color-bg-page)]/90 backdrop-blur-md"
            />
            <div className="fixed right-[calc(1rem+env(safe-area-inset-right))] top-[calc(1rem+env(safe-area-inset-top))] z-50">
                <LanguageSwitcher />
            </div>
            {children}
        </div>
    );
}
