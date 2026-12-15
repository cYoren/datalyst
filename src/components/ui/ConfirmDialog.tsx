'use client';

import React from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

interface ConfirmDialogProps {
    isOpen: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
    closeLabel?: string;
    variant?: 'destructive' | 'default';
    isLoading?: boolean;
    onConfirm: () => void | Promise<void>;
    onCancel: () => void;
}

export function ConfirmDialog({
    isOpen,
    title,
    description,
    confirmLabel,
    cancelLabel,
    closeLabel,
    variant = 'destructive',
    isLoading = false,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    return (
        <Modal isOpen={isOpen} onClose={onCancel} title={title} closeLabel={closeLabel ?? cancelLabel}>
            <div className="space-y-5">
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{description}</p>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>
                        {cancelLabel}
                    </Button>
                    <Button type="button" variant={variant} onClick={() => void onConfirm()} isLoading={isLoading}>
                        {confirmLabel}
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
