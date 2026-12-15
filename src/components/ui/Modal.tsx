'use client';

import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';


interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title?: string;
    closeLabel?: string;
    children: React.ReactNode;
}

export const Modal = ({ isOpen, onClose, title, closeLabel = 'Close', children }: ModalProps) => {
    const [mounted, setMounted] = React.useState(false);
    const titleId = useId();

    useEffect(() => {
        const frame = requestAnimationFrame(() => setMounted(true));
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            cancelAnimationFrame(frame);
            document.body.style.overflow = 'unset';
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!mounted || !isOpen) return null;

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] sm:pt-[calc(1.5rem+env(safe-area-inset-top))] sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pl-[calc(1.5rem+env(safe-area-inset-left))] sm:pr-[calc(1.5rem+env(safe-area-inset-right))]"
        >
            {/* Backdrop */}
            <div
                aria-hidden="true"
                className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-backdrop-in"
                onClick={onClose}
            />

            {/* Content */}
            <div className="relative w-full max-w-lg border border-[var(--color-border-hover)] bg-[var(--bg-card)] rounded-[var(--radius-card)] shadow-[var(--shadow-elevated)] animate-scale-in overflow-hidden max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] sm:max-h-[calc(100dvh-3rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex flex-col">
                <div className="flex items-center justify-between p-4 border-b border-[var(--color-border)]">
                    <h2 id={titleId} className="text-lg font-semibold text-[var(--text-primary)] font-display">{title}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={closeLabel}
                        className="pressable inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-button)] hover:bg-[var(--color-bg-subtle)] text-[var(--text-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
                    >
                        <X className="h-5 w-5" aria-hidden="true" suppressHydrationWarning />
                    </button>
                </div>

                <div className="p-4 overflow-y-auto overscroll-contain">
                    {children}
                </div>
            </div>
        </div>,
        document.body
    );
};
