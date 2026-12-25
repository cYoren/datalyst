'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, ChartColumn, BookOpen, Calendar, FlaskConical, Plus, CirclePlus, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { UserMenu } from '@/components/ui/UserMenu';
import { ToastProvider } from '@/components/ui/Toast';
import { SWRProvider } from '@/providers/SWRProvider';
import { BillingProvider } from '@/providers/BillingProvider';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { syncHealth } from '@/lib/health';
import { useT } from '@/i18n/client';
import Image from 'next/image';
import { pendingDoseRedactionSignal, redactPendingDoses } from '@/lib/pending-dose-storage';

export default function AppLayout({ children }: { children: React.ReactNode }) {
    const t = useT();
    const pathname = usePathname();
    const [user, setUser] = useState<{ id?: string; email?: string; name?: string } | null>(null);
    const [userLoaded, setUserLoaded] = useState(false);
    const [currentHash, setCurrentHash] = useState('');

    useEffect(() => {
        const onStorage = (event: StorageEvent) => {
            if (event.key !== pendingDoseRedactionSignal || !event.newValue) return;
            try {
                const message = JSON.parse(event.newValue);
                if (typeof message.ownerId !== 'string' || !message.ownerId) return;
                if (redactPendingDoses(sessionStorage, message.ownerId) > 0) window.location.reload();
            } catch { /* The tab cannot safely modify unavailable storage. */ }
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

    useEffect(() => {
        const loadUser = async () => {
            try {
                const res = await fetch('/api/user');
                if (res.ok) {
                    const data = await res.json();
                    if (data.email) {
                        setUser({
                            id: data.id,
                            email: data.email,
                            name: data.name || data.email.split('@')[0]
                        });
                        setUserLoaded(true);
                        return;
                    }
                }
            } catch (error) {
                console.error('API user fetch failed, falling back to auth session:', error);
            }

            try {
                const { createClient } = await import('@/lib/supabase/client');
                const supabase = createClient();
                const { data: { user: authUser } } = await supabase.auth.getUser();

                if (authUser?.email) {
                    setUser({
                        id: authUser.id,
                        email: authUser.email,
                        name: authUser.email.split('@')[0]
                    });
                }
            } catch (authError) {
                console.error('Auth session fetch failed:', authError);
            }
            setUserLoaded(true);
        };

        loadUser();
    }, []);

    // Health import: on app open and whenever the app comes back to the foreground. No-op unless connected.
    useEffect(() => {
        void syncHealth();
        const onVisible = () => { if (document.visibilityState === 'visible') void syncHealth(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, []);

    useEffect(() => {
        const syncHash = () => {
            if (typeof window !== 'undefined') {
                setCurrentHash(window.location.hash || '');
            }
        };

        syncHash();
        window.addEventListener('hashchange', syncHash);
        return () => window.removeEventListener('hashchange', syncHash);
    }, [pathname]);

    // Four destinations, in the product's own vocabulary (AGENTS.md, ROADMAP.md A1):
    // Today, Data, Lab and the profile menu, with Create kept as the centre action.
    const navItems = [
        { href: '/dashboard', icon: Calendar, label: t('app.nav.today') },
        { href: '/data', icon: ChartColumn, label: t('app.nav.data') },
        { href: '/lab', icon: FlaskConical, label: t('app.nav.lab'), title: t('app.nav.labTitle') },
        { href: '/habits/new', icon: CirclePlus, label: t('app.nav.createTracker') },
    ];

    const secondaryNavItems = [
        { href: '/levels', icon: Activity, label: t('app.nav.levels') },
        { href: '/habits/templates', icon: BookOpen, label: t('app.nav.templates') },
        { href: '/settings', icon: Settings, label: t('app.nav.settings') },
    ];

    const mobileNavItems = [
        { href: '/dashboard', icon: Calendar, label: t('app.nav.today') },
        { href: '/data', icon: ChartColumn, label: t('app.nav.data') },
        { href: '/habits/new', icon: Plus, label: t('app.nav.create'), isCreate: true },
        { href: '/lab', icon: FlaskConical, label: t('app.nav.lab') },
    ];

    const isItemActive = (href: string) => {
        const [basePath, hash] = href.split('#');
        return href.includes('#')
            ? pathname === basePath && currentHash === `#${hash}`
            : pathname === href && currentHash !== '#daily-checkin';
    };

    const renderDesktopItem = (item: typeof navItems[number]) => {
        const isActive = isItemActive(item.href);
        return (
            <Link
                key={item.href}
                href={item.href}
                suppressHydrationWarning
                aria-current={isActive ? 'page' : undefined}
                title={item.title}
                className={cn(
                    'mx-3 flex items-center gap-3 rounded-[var(--radius-button)] px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                        ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--color-bg-card)] hover:text-[var(--text-primary)]'
                )}
            >
                <item.icon className={cn('h-4 w-4 shrink-0', isActive && 'text-[var(--color-accent)]')} suppressHydrationWarning />
                {item.label}
            </Link>
        );
    };

    return (
        <div
            data-app-shell
            className="min-h-dvh bg-[var(--bg-app)] pb-[calc(6rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] sm:pb-[env(safe-area-inset-bottom)] sm:pt-[env(safe-area-inset-top)] sm:pl-[calc(16rem+env(safe-area-inset-left))] sm:pr-[env(safe-area-inset-right)]"
        >
            {/* Top Safe-Area Shield keeps scrolled content clear of the translucent mobile status bar / notch */}
            <div
                aria-hidden="true"
                data-safe-area-top-shield
                className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[env(safe-area-inset-top)] bg-[var(--bg-app)]/90 backdrop-blur-md"
            />

            {/* Desktop Sidebar */}
            <aside className="hidden sm:flex fixed inset-y-0 left-0 w-[calc(16rem+env(safe-area-inset-left))] flex-col bg-[var(--color-bg-app)] border-r border-[var(--color-border)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
                <Link href="/dashboard" className="flex h-[60px] items-center gap-2.5 border-b border-[var(--color-border)] px-5 font-display text-[1.05rem] font-semibold tracking-[-0.02em] text-[var(--color-text-primary)]">
                    <Image src="/assets/logo.png" alt="" width={28} height={28} className="rounded-[7px]" />
                    Datalyst
                </Link>

                <nav className="min-h-0 flex-1 overflow-y-auto py-3" aria-label={t('app.nav.main')}>
                    {navItems.map(renderDesktopItem)}
                    {secondaryNavItems.map(renderDesktopItem)}
                </nav>

                {/* User Menu for Desktop */}
                {user && <UserMenu user={user} variant="desktop" />}
            </aside>

            {/* Mobile Bottom Nav */}
            <nav aria-label={t('app.nav.main')} className="sm:hidden fixed bottom-0 inset-x-0 z-40 flex justify-around border-t border-[var(--color-border)] bg-[var(--color-nav-bg)] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-md">
                {mobileNavItems.map(item => {
                    const isActive = isItemActive(item.href);
                    const isCreate = 'isCreate' in item && item.isCreate;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            suppressHydrationWarning
                            aria-current={isActive ? 'page' : undefined}
                            aria-label={isCreate ? t('app.nav.createTracker') : undefined}
                            className={cn(
                                "flex flex-col items-center justify-center p-2 transition-colors w-full min-h-[48px]",
                                isActive
                                    ? "text-[var(--color-text-primary)]"
                                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            )}
                            onClick={() => {
                                void triggerSelectionHaptic();
                            }}
                        >
                            {isCreate ? (
                                <span className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-button)] bg-[var(--color-text-primary)] text-[var(--color-on-accent)]">
                                    <item.icon className="h-5 w-5" suppressHydrationWarning />
                                </span>
                            ) : (
                                <>
                                    <item.icon className={cn("h-5 w-5 mb-1", isActive && "text-[var(--color-accent)]")} suppressHydrationWarning />
                                    <span className="text-[11px] font-medium">{item.label}</span>
                                </>
                            )}
                        </Link>
                    );
                })}
                {/* User Menu for Mobile */}
                {user && <UserMenu user={user} variant="mobile" />}
            </nav>

            {/* Main Content */}
            <main className="max-w-5xl mx-auto px-4 py-5 sm:px-8 sm:py-8 animate-fade-in min-h-screen-safe">
                <SWRProvider ownerId={user?.id}>
                    <ToastProvider>
                        <BillingProvider userId={user?.id ?? null} ready={userLoaded}>
                            {children}
                        </BillingProvider>
                    </ToastProvider>
                </SWRProvider>
            </main>
        </div>
    );
}
