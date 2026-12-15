'use client';

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { CircleCheck, CircleX, CircleAlert, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ToastAction {
    label: string;
    onClick: () => void | Promise<void>;
}

export interface ToastOptions {
    duration?: number;
    action?: ToastAction;
}

interface Toast {
    id: string;
    type: 'success' | 'error' | 'info';
    message: string;
    duration?: number;
    action?: ToastAction;
}

interface ToastContextType {
    showToast: (type: Toast['type'], message: string, durationOrOptions?: number | ToastOptions) => void;
    success: (message: string, options?: ToastOptions) => void;
    error: (message: string, options?: ToastOptions) => void;
    info: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error('useToast must be used within ToastProvider');
    }
    return context;
}

export function useOptionalToast() {
    return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

    const removeToast = useCallback((id: string) => {
        const timer = timersRef.current.get(id);
        if (timer) {
            clearTimeout(timer);
            timersRef.current.delete(id);
        }
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    useEffect(() => {
        const timers = timersRef.current;
        return () => {
            timers.forEach((timer) => clearTimeout(timer));
            timers.clear();
        };
    }, []);

    const showToast = useCallback((type: Toast['type'], message: string, durationOrOptions: number | ToastOptions = 3000) => {
        const options: ToastOptions = typeof durationOrOptions === 'number'
            ? { duration: durationOrOptions }
            : durationOrOptions;
        const duration = options.duration ?? (options.action ? 6000 : 3000);
        const id = Math.random().toString(36).slice(2);
        const toast: Toast = { id, type, message, duration, action: options.action };

        setToasts(prev => [...prev, toast]);

        if (duration > 0) {
            const timer = setTimeout(() => removeToast(id), duration);
            timersRef.current.set(id, timer);
        }
    }, [removeToast]);

    const success = useCallback((message: string, options?: ToastOptions) => showToast('success', message, options ?? 3000), [showToast]);
    const error = useCallback((message: string, options?: ToastOptions) => showToast('error', message, options ?? 5000), [showToast]);
    const info = useCallback((message: string, options?: ToastOptions) => showToast('info', message, options ?? 3000), [showToast]);

    return (
        <ToastContext.Provider value={{ showToast, success, error, info }}>
            {children}
            <ToastContainer toasts={toasts} onDismiss={removeToast} />
        </ToastContext.Provider>
    );
}

function ToastContainer({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
    if (toasts.length === 0) return null;

    return (
        <div
            aria-live="polite"
            className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] sm:bottom-[calc(2rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[var(--z-toast)] flex flex-col gap-2 pointer-events-none max-w-[calc(100vw-2rem-env(safe-area-inset-left)-env(safe-area-inset-right))]"
        >
            {toasts.map(toast => (
                <ToastItem key={toast.id} toast={toast} onDismiss={() => onDismiss(toast.id)} />
            ))}
        </div>
    );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
    const icons = {
        success: <CircleCheck className="h-5 w-5 shrink-0 text-[var(--color-success)]" aria-hidden="true" />,
        error: <CircleX className="h-5 w-5 shrink-0 text-[var(--color-error)]" aria-hidden="true" />,
        info: <CircleAlert className="h-5 w-5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />,
    };

    const backgrounds = {
        success: 'border-[var(--color-success)]/50',
        error: 'border-[var(--color-error)]/50',
        info: 'border-[var(--color-accent)]/50',
    };

    return (
        <div
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={cn(
                "pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-[var(--radius-card)] border bg-[var(--color-bg-subtle)] shadow-[var(--shadow-elevated)]",
                "animate-toast-in w-[min(calc(100vw-2rem-env(safe-area-inset-left)-env(safe-area-inset-right)),420px)] sm:w-auto sm:min-w-[280px] sm:max-w-[420px]",
                backgrounds[toast.type]
            )}
        >
            {icons[toast.type]}
            <span className="flex-1 text-sm font-medium text-[var(--color-text-primary)]">{toast.message}</span>
            {toast.action && (
                <button
                    type="button"
                    onClick={() => {
                        const action = toast.action;
                        onDismiss();
                        void action?.onClick();
                    }}
                    className="pressable shrink-0 rounded-[var(--radius-button)] px-2.5 py-1.5 text-sm font-semibold text-[var(--color-accent)] hover:bg-[var(--color-accent-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
                >
                    {toast.action.label}
                </button>
            )}
            <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss notification"
                className="pressable inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-button)] text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
            >
                <X className="h-4 w-4" aria-hidden="true" />
            </button>
        </div>
    );
}
