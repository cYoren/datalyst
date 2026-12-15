'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { TrackerIcon } from '@/components/ui/TrackerIcon';
import { Search, Tag, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { HABIT_TEMPLATES, localizeTemplate } from '@/lib/templates';
import { Skeleton } from '@/components/ui/Skeleton';
import type { HabitSchedule, HabitSubvariable } from '@/types';
import { useI18n } from '@/i18n/client';

export interface Template {
    id: string;
    templateOrigin?: string;
    name: string;
    icon: string;
    color: string;
    description?: string;
    useCount: number;
    subvariableTemplate: HabitSubvariable[];
    defaultSchedule?: HabitSchedule;
}

interface TemplateSelectorProps {
    onSelect: (template: Template | null) => void;
    selectedTemplate: Template | null;
}

// Convert static templates to the Template shape, in the reader's language.
function starterTemplates(locale: 'en' | 'pt-BR'): Template[] {
    return HABIT_TEMPLATES.map((template) => {
        const localized = localizeTemplate(template, locale);
        return {
            id: `starter-${localized.id}`,
            templateOrigin: localized.id,
            name: localized.name,
            icon: localized.icon,
            color: localized.color,
            description: localized.description,
            useCount: 0,
            subvariableTemplate: localized.subvariables,
        };
    });
}

export const TemplateSelector = ({ onSelect, selectedTemplate }: TemplateSelectorProps) => {
    const { t, locale } = useI18n();
    const [query, setQuery] = useState('');
    const [dbTemplates, setDbTemplates] = useState<Template[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);

    const templates = useMemo(() => starterTemplates(locale), [locale]);

    // Filter static templates by query
    const filteredStarter = useMemo(() => {
        if (!query) return templates;
        const q = query.toLowerCase();
        return templates.filter(
            (template) => template.name.toLowerCase().includes(q) || template.description?.toLowerCase().includes(q)
        );
    }, [query, templates]);

    useEffect(() => {
        const fetchTemplates = async () => {
            setIsLoading(true);
            try {
                const url = query
                    ? `/api/templates?q=${encodeURIComponent(query)}`
                    : '/api/templates';
                const res = await fetch(url);

                if (!res.ok) {
                    console.error('Failed to fetch templates:', res.status, res.statusText);
                    setDbTemplates([]);
                    return;
                }

                const contentType = res.headers.get('content-type');
                if (!contentType || !contentType.includes('application/json')) {
                    console.error('Response is not JSON:', contentType);
                    setDbTemplates([]);
                    return;
                }

                const data = await res.json();
                setDbTemplates(Array.isArray(data) ? data : []);
            } catch (error) {
                console.error('Failed to fetch templates:', error);
                setDbTemplates([]);
            } finally {
                setIsLoading(false);
            }
        };

        const debounce = setTimeout(fetchTemplates, 300);
        return () => clearTimeout(debounce);
    }, [query]);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSelect = (template: Template) => {
        onSelect(template);
        setQuery(template.name);
        setIsOpen(false);
    };

    const handleClear = () => {
        onSelect(null);
        setQuery('');
        setIsOpen(true);
    };

    const renderTemplateRow = (template: Template) => (
        <button
            key={template.id}
            type="button"
            onClick={() => handleSelect(template)}
            className="w-full px-4 py-3 flex items-center gap-3 hover:bg-[var(--color-control-bg-hover)] transition-colors text-left"
        >
            <div
                className="h-10 w-10 rounded-[var(--radius-card)] flex items-center justify-center text-xl flex-shrink-0"
                style={{ backgroundColor: template.color + '20' }}
            >
                <TrackerIcon value={template.icon} className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
                <div className="font-medium text-[var(--text-primary)] truncate">
                    {template.name}
                </div>
                {template.description && (
                    <div className="text-sm text-[var(--text-secondary)] truncate">
                        {template.description}
                    </div>
                )}
                <div className="flex items-center gap-3 mt-1 text-xs text-[var(--text-tertiary)]">
                    <span className="flex items-center gap-1">
                        <Tag className="h-3 w-3" suppressHydrationWarning />
                        {t('habits.selector.variables', { count: template.subvariableTemplate.length })}
                    </span>
                    {template.useCount > 0 && (
                        <span className="flex items-center gap-1">
                            <TrendingUp className="h-3 w-3" suppressHydrationWarning />
                            {t('habits.selector.used', { count: template.useCount })}
                        </span>
                    )}
                </div>
            </div>
        </button>
    );

    const hasStarter = filteredStarter.length > 0;
    const hasDb = dbTemplates.length > 0;
    const hasAny = hasStarter || hasDb;

    return (
        <div ref={wrapperRef} className="relative">
            <label className="label-mono mb-2 block">
                {t('habits.selector.label')}
            </label>

            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-[var(--text-tertiary)]" suppressHydrationWarning />
                <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setIsOpen(true);
                    }}
                    onFocus={() => setIsOpen(true)}
                    placeholder={t('habits.selector.placeholder')}
                    className={cn(
                        "w-full h-12 pl-10 pr-4 rounded-[var(--radius-card)] border bg-[var(--color-control-bg)] text-[var(--text-primary)] focus:bg-[var(--color-control-bg-focus)]",
                        "focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]",
                        selectedTemplate
                            ? "border-[var(--color-accent)] bg-[var(--color-accent-light)]"
                            : "border-[var(--color-control-border)]"
                    )}
                />
                {selectedTemplate && (
                    <button
                        type="button"
                        onClick={handleClear}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] text-sm font-medium"
                    >
                        {t('habits.selector.clear')}
                    </button>
                )}
            </div>

            {isOpen && (
                <div className="absolute z-50 w-full mt-2 bg-[var(--color-bg-card)] border border-[var(--color-control-border)] max-h-80 overflow-auto">
                    {isLoading && !hasStarter ? (
                        <div className="p-4 space-y-3">
                            <Skeleton className="h-12 w-full rounded-[var(--radius-card)]" />
                            <Skeleton className="h-12 w-full rounded-[var(--radius-card)]" />
                            <Skeleton className="h-12 w-full rounded-[var(--radius-card)]" />
                        </div>
                    ) : !hasAny ? (
                        <div className="p-4 text-center text-[var(--text-secondary)]">
                            {query ? (
                                <>
                                    <p className="mb-2">{t('habits.selector.noneFound')}</p>
                                    <p className="text-sm">{t('habits.selector.keepTyping')}</p>
                                </>
                            ) : (
                                <p>{t('habits.selector.noneAvailable')}</p>
                            )}
                        </div>
                    ) : (
                        <div className="py-2">
                            {hasStarter && (
                                <>
                                    <div className="px-4 py-2 text-xs font-semibold text-[var(--text-tertiary)]">
                                        {t('habits.selector.starter')}
                                    </div>
                                    {filteredStarter.map(renderTemplateRow)}
                                </>
                            )}
                            {hasDb && (
                                <>
                                    <div className={cn(
                                        "px-4 py-2 text-xs font-semibold text-[var(--text-tertiary)]",
                                        hasStarter && "border-t border-[var(--color-border)] mt-1 pt-3"
                                    )}>
                                        {t('habits.selector.mine')}
                                    </div>
                                    {dbTemplates.map(renderTemplateRow)}
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            {selectedTemplate && (
                <div className="mt-3 p-3 bg-[var(--color-accent-light)] border border-[var(--color-accent)] rounded-[var(--radius-card)]">
                    <div className="flex items-center gap-2 text-sm">
                        <Tag className="h-4 w-4 text-[var(--color-accent)]" suppressHydrationWarning />
                        <span className="font-medium text-[var(--text-primary)]">
                            {t('habits.selector.using', { name: selectedTemplate.name })}
                        </span>
                    </div>
                    {selectedTemplate.subvariableTemplate.length > 0 && (
                        <div className="mt-2 text-xs text-[var(--text-secondary)]">
                            {t('habits.selector.includes', {
                                names: selectedTemplate.subvariableTemplate.map((s) => s.name).join(', '),
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
