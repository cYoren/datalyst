'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { HabitForm, type HabitFormData } from '@/components/forms/HabitForm';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { FormPageSkeleton } from '@/components/ui/Skeleton';
import { useOptionalToast } from '@/components/ui/Toast';
import { ArrowLeft, Save } from 'lucide-react';
import { useT } from '@/i18n/client';

export default function EditHabitPage({ params }: { params: Promise<{ id: string }> }) {
    const t = useT();
    const toast = useOptionalToast();
    const router = useRouter();
    const [habit, setHabit] = useState<(Partial<HabitFormData> & { id: string }) | null>(null);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
    const [habitId, setHabitId] = useState<string>('');
    const [isSavingTemplate, setIsSavingTemplate] = useState(false);
    const [templateSaved, setTemplateSaved] = useState(false);

    useEffect(() => {
        const initParams = async () => {
            const resolvedParams = await params;
            setHabitId(resolvedParams.id);
        };
        initParams();
    }, [params]);

    useEffect(() => {
        if (!habitId) return;

        const fetchHabit = async () => {
            try {
                const res = await fetch(`/api/habits/${habitId}`);
                if (!res.ok) {
                    throw new Error('Habit not found');
                }

                // Check if response is JSON
                const contentType = res.headers.get('content-type');
                if (!contentType || !contentType.includes('application/json')) {
                    throw new Error('Invalid response format');
                }

                const data = await res.json();
                setHabit(data);
            } catch (error) {
                console.error('Failed to fetch habit:', error);
                toast?.error(t('habits.edit.notFound'));
                router.push('/dashboard');
            } finally {
                setLoading(false);
            }
        };

        fetchHabit();
    }, [habitId, router, t, toast]);

    const handleSubmit = async (data: HabitFormData) => {
        if (!habitId) return;

        setIsSubmitting(true);
        try {
            const res = await fetch(`/api/habits/${habitId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            if (!res.ok) {
                // Check if response is JSON before trying to parse it
                const contentType = res.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    const json = await res.json();
                    const errorMessage = typeof json.error === 'string' ? json.error : t('habits.edit.errorUpdate');
                    toast?.error(errorMessage);
                    throw new Error(errorMessage);
                } else {
                    toast?.error(t('habits.edit.errorUpdateServer'));
                    throw new Error('Server returned non-JSON error');
                }
            }

            router.push('/dashboard');
        } catch (error) {
            console.error(error);
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!habitId) return;
        setShowArchiveConfirm(false);

        try {
            const res = await fetch(`/api/habits/${habitId}`, {
                method: 'DELETE'
            });

            if (!res.ok) {
                throw new Error('Failed to delete habit');
            }

            router.push('/dashboard');
        } catch (error) {
            console.error(error);
            toast?.error(t('habits.edit.errorArchive'));
        }
    };

    const handleSaveAsTemplate = async () => {
        if (!habit) return;
        setIsSavingTemplate(true);
        try {
            const res = await fetch('/api/templates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: habit.name,
                    description: habit.description || '',
                    color: habit.color,
                    icon: habit.icon,
                    subvariableTemplate: habit.subvariables || [],
                }),
            });
            if (!res.ok) throw new Error('Failed to save template');
            setTemplateSaved(true);
            setTimeout(() => setTemplateSaved(false), 2000);
        } catch (error) {
            console.error(error);
            toast?.error(t('habits.edit.errorSaveTemplate'));
        } finally {
            setIsSavingTemplate(false);
        }
    };

    if (loading) {
        return <FormPageSkeleton />;
    }

    if (!habit) {
        return null;
    }

    return (
        <div className="space-y-6">
            <header className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => router.back()}
                        className="flex items-center gap-2"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        {t('common.actions.back')}
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('habits.edit.title')}</h1>
                        <p className="text-[var(--text-secondary)]">{t('habits.edit.subtitle')}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleSaveAsTemplate}
                        disabled={isSavingTemplate || templateSaved}
                        className="flex items-center gap-2"
                    >
                        <Save className="h-4 w-4" />
                        {templateSaved
                            ? t('habits.edit.templateSaved')
                            : isSavingTemplate
                                ? t('habits.edit.templateSaving')
                                : t('habits.edit.saveAsTemplate')}
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowArchiveConfirm(true)}
                        className="text-[var(--color-coral)] hover:text-[var(--color-coral)] hover:bg-[var(--color-coral)]/10"
                    >
                        {t('habits.edit.archiveTracker')}
                    </Button>
                </div>
            </header>

            <HabitForm
                initialData={habit}
                onSubmit={handleSubmit}
                isSubmitting={isSubmitting}
            />

            {/* Archive Confirmation Modal */}
            <Modal
                isOpen={showArchiveConfirm}
                onClose={() => setShowArchiveConfirm(false)}
                title={t('habits.edit.archiveTitle')}
            >
                <div className="space-y-4">
                    <p className="text-[var(--text-secondary)]">
                        {t('habits.edit.archiveBody')}
                    </p>
                    <div className="flex gap-3 justify-end">
                        <Button variant="ghost" onClick={() => setShowArchiveConfirm(false)}>
                            {t('common.actions.cancel')}
                        </Button>
                        <Button
                            onClick={handleDelete}
                            className="bg-[var(--color-coral)] hover:bg-[var(--color-coral)] text-[var(--color-on-accent)]"
                        >
                            {t('habits.edit.archive')}
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
