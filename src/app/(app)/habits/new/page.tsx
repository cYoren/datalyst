'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { HabitForm, type HabitFormData } from '@/components/forms/HabitForm';
import { useOptionalToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/client';

export default function NewHabitPage() {
    const t = useT();
    const toast = useOptionalToast();
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = React.useState(false);

    const handleSubmit = async (data: HabitFormData) => {
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/habits', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            if (!res.ok) {
                // Check if response is JSON before trying to parse it
                const contentType = res.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    const json = await res.json();
                    const errorMessage = typeof json.error === 'string' ? json.error : t('habits.new.errorCreate');
                    toast?.error(errorMessage);
                    throw new Error(errorMessage);
                } else {
                    toast?.error(t('habits.new.errorCreateServer'));
                    throw new Error('Server returned non-JSON error');
                }
            }

            router.push('/dashboard');
        } catch (error) {
            console.error(error);
            setIsSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            <header>
                <div>
                    <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('habits.new.title')}</h1>
                    <p className="text-[var(--text-secondary)]">{t('habits.new.subtitle')}</p>
                </div>
            </header>

            <HabitForm onSubmit={handleSubmit} isSubmitting={isSubmitting} />
        </div>
    );
}
