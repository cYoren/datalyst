'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSWRConfig } from 'swr';
import { createClient } from '@/lib/supabase/client';
import { clearPersistedCache } from '@/providers/SWRProvider';
import { clearWidget } from '@/lib/widget';
import { LogOut, Settings, ChevronDown, Microscope, CircleUser, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { useT } from '@/i18n/client';
import { redactPendingDoses, signalPendingDoseRedaction } from '@/lib/pending-dose-storage';

interface UserMenuProps {
    user: {
        id?: string;
        email?: string;
        name?: string;
    };
    variant?: 'desktop' | 'mobile';
}

export function UserMenu({ user, variant = 'desktop' }: UserMenuProps) {
    const t = useT();
    const router = useRouter();
    // The app's cache provider (persisted), not the module-level default cache.
    const { mutate } = useSWRConfig();
    const [isOpen, setIsOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleLogout = async () => {
        setIsLoggingOut(true);
        try {
            try { if (user.id) redactPendingDoses(sessionStorage, user.id); } catch { /* Browser storage may be unavailable. */ }
            if (user.id) signalPendingDoseRedaction(user.id);
            const supabase = createClient();
            await supabase.auth.signOut();
            // Drop cached responses so the next account never sees this one's data,
            // then clear the home screen widget last so no in-flight fetch refills it.
            await mutate(() => true, undefined, { revalidate: false });
            // The in-memory cache is gone; the persisted blob has to go too, or the
            // next launch restores it before the new session revalidates.
            clearPersistedCache();
            await clearWidget();

            // Also call our logout API to ensure server-side cleanup
            await fetch('/api/auth/logout', {
                method: 'POST',
            });

            router.push('/login');
            router.refresh();
        } catch (error) {
            console.error('Logout error:', error);
            setIsLoggingOut(false);
        }
    };

    if (variant === 'mobile') {
        return (
            <div className="relative w-full">
                <button
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    onClick={() => {
                        void triggerSelectionHaptic();
                        setIsOpen(!isOpen);
                    }}
                    className={cn(
                        "flex flex-col items-center justify-center p-2 transition-colors w-full min-h-[48px]",
                        isOpen ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    )}
                >
                    {/* The same line icon as the tabs beside it, not an initials bubble. */}
                    <CircleUser className={cn("h-5 w-5 mb-1", isOpen && "text-[var(--color-accent)]")} />
                    <span className="text-[11px] font-medium">{t('app.user.profile')}</span>
                </button>

                {isOpen && (
                    <>
                        <div
                            className="fixed inset-0 z-40 bg-black/50"
                            onClick={() => setIsOpen(false)}
                        />
                        <div className="absolute bottom-full right-0 mb-4 w-72 max-w-[calc(100vw-1.5rem-env(safe-area-inset-left)-env(safe-area-inset-right))] max-h-[calc(100dvh-7rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] overflow-y-auto bg-[var(--bg-card)] rounded-[var(--radius-card)] shadow-[var(--shadow-elevated)] border border-[var(--color-border)] z-50 animate-slide-up">
                            <div className="p-5 border-b border-[var(--color-border)] bg-[var(--color-bg-subtle)]">
                                <p className="font-bold text-[var(--text-primary)] truncate">
                                    {user.name || t('app.user.fallback')}
                                </p>
                                <p className="text-xs text-[var(--text-secondary)] truncate opacity-70">
                                    {user.email}
                                </p>
                            </div>

                            <div className="py-2">
                                <Link
                                    href="/pro"
                                    onClick={() => setIsOpen(false)}
                                    className="w-full flex items-center gap-3 px-5 py-4 text-[var(--text-primary)] hover:bg-[var(--color-bg-subtle)] transition-colors"
                                >
                                    <div className="p-2 rounded-[var(--radius-card)] bg-[var(--color-accent-light)] text-[var(--color-accent)]">
                                        <Sparkles className="h-4 w-4" />
                                    </div>
                                    <span className="font-medium">{t('pro.title')}</span>
                                </Link>
                                <Link
                                     href="/about"
                                    onClick={() => setIsOpen(false)}
                                    className="w-full flex items-center gap-3 px-5 py-4 text-[var(--text-primary)] hover:bg-[var(--color-bg-subtle)] transition-colors"
                                >
                                    <div className="p-2 rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] text-[var(--text-secondary)]">
                                        <Microscope className="h-4 w-4" />
                                    </div>
                                    <span className="font-medium">{t('app.user.about')}</span>
                                </Link>
                                <Link
                                    href="/settings"
                                    onClick={() => setIsOpen(false)}
                                    className="w-full flex items-center gap-3 px-5 py-4 text-[var(--text-secondary)] hover:bg-[var(--color-bg-subtle)] transition-colors"
                                >
                                    <div className="p-2 rounded-[var(--radius-card)] bg-[var(--color-bg-subtle)] text-[var(--text-tertiary)]">
                                        <Settings className="h-4 w-4" />
                                    </div>
                                    <span className="font-medium">{t('app.user.settings')}</span>
                                </Link>
                            </div>

                            <div className="border-t border-[var(--color-border)] bg-[var(--color-bg-subtle)]/50 p-2">
                                <button
                                    onClick={async () => {
                                        void triggerSelectionHaptic();
                                        await handleLogout();
                                    }}
                                    disabled={isLoggingOut}
                                    className="w-full flex items-center gap-3 px-4 py-3 text-[var(--color-error)] hover:bg-[var(--color-error)]/5 rounded-[var(--radius-button)] transition-colors disabled:opacity-50"
                                >
                                    <LogOut className="h-4 w-4" />
                                    <span className="font-semibold">{isLoggingOut ? t('app.user.signingOut') : t('app.user.signOut')}</span>
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        );
    }

    return (
        <div className="relative px-4 mt-auto mb-4">
            <button
                onClick={() => {
                    void triggerSelectionHaptic();
                    setIsOpen(!isOpen);
                }}
                className={cn(
                    "w-full flex items-center gap-3 px-4 py-3 rounded-[var(--radius-button)] pressable",
                    isOpen ? "bg-[var(--color-bg-subtle)]" : "hover:bg-[var(--color-bg-subtle)]"
                )}
            >
                <CircleUser className="h-6 w-6 shrink-0 text-[var(--text-secondary)]" />
                <div className="flex-1 text-left min-w-0">
                    <p className="font-medium text-[var(--text-primary)] text-sm truncate">
                        {user.name || t('app.user.fallback')}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] truncate">
                        {user.email}
                    </p>
                </div>
                <ChevronDown className={cn(
                    "h-4 w-4 text-[var(--text-tertiary)] transition-transform",
                    isOpen && "rotate-180"
                )} />
            </button>

            {isOpen && (
                <>
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setIsOpen(false)}
                    />
                    <div className="absolute bottom-full left-4 right-4 mb-2 bg-[var(--bg-card)] rounded-[var(--radius-card)] shadow-[var(--shadow-elevated)] border border-[var(--color-border)] z-50 overflow-hidden">
                        <Link
                            href="/pro"
                            onClick={() => setIsOpen(false)}
                            className="w-full flex items-center gap-3 px-4 py-3 text-[var(--text-secondary)] hover:bg-[var(--color-bg-subtle)] transition-colors"
                        >
                            <Sparkles className="h-4 w-4" />
                            <span>{t('pro.title')}</span>
                        </Link>
                        <Link
                            href="/about"
                            className="w-full flex items-center gap-3 px-4 py-3 text-[var(--text-secondary)] hover:bg-[var(--color-bg-subtle)] transition-colors"
                        >
                            <Microscope className="h-4 w-4" />
                            <span>{t('app.user.aboutShort')}</span>
                        </Link>
                        <Link
                            href="/settings"
                            className="w-full flex items-center gap-3 px-4 py-3 text-[var(--text-secondary)] hover:bg-[var(--color-bg-subtle)] transition-colors"
                        >
                            <Settings className="h-4 w-4" />
                            <span>{t('app.user.settings')}</span>
                        </Link>
                        <button
                            onClick={async () => {
                                void triggerSelectionHaptic();
                                await handleLogout();
                            }}
                            disabled={isLoggingOut}
                            className="w-full flex items-center gap-3 px-4 py-3 text-[var(--text-secondary)] hover:bg-[var(--color-bg-subtle)] transition-colors disabled:opacity-50"
                        >
                            <LogOut className="h-4 w-4" />
                            <span>{isLoggingOut ? t('app.user.signingOut') : t('app.user.signOut')}</span>
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}
