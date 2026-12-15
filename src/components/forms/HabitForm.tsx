'use client';

import React, { useState } from 'react';
import { TrackerIcon, TRACKER_ICONS, DEFAULT_TRACKER_ICON, resolveTrackerIcon } from '@/components/ui/TrackerIcon';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { TemplateSelector, type Template } from '@/components/habits/TemplateSelector';
import { SubvariableType } from '@/lib/subvariable-types';
import { Plus, Trash2, GripVertical } from 'lucide-react';
import { InfoTooltip } from '@/components/ui/Tooltip';
import { cn } from '@/lib/utils';
import type { HabitSchedule, HabitSubvariable } from '@/types';
import { useT } from '@/i18n/client';

export interface HabitFormProps {
    initialData?: Partial<HabitFormData>;
    onSubmit: (data: HabitFormData) => Promise<void>;
    isSubmitting?: boolean;
}

export interface HabitFormData {
    name: string;
    description: string;
    color: string;
    icon: string;
    scheduleType: ScheduleType;
    scheduleDays: number[];
    timeBlock: TimeBlock;
    schedule: HabitSchedule;
    subvariables: HabitSubvariable[];
    templateId?: string;
    templateOrigin?: string;
}

type ScheduleType = 'DAILY' | 'WEEKLY' | 'ADHOC';
type TimeBlock = 'MORNING' | 'AFTERNOON' | 'EVENING' | 'ANYTIME';
type GoalDirection = 'HIGHER_BETTER' | 'LOWER_BETTER' | 'NEUTRAL';

export const HabitForm = ({ initialData, onSubmit, isSubmitting }: HabitFormProps) => {
    const t = useT();
    const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
    const [creationStep, setCreationStep] = useState<'template' | 'details'>(initialData ? 'details' : 'template');
    const [name, setName] = useState(initialData?.name || '');
    const [description, setDescription] = useState(initialData?.description || '');
    const [color, setColor] = useState(initialData?.color || '#3b82f6');
    const [icon, setIcon] = useState(initialData?.icon || DEFAULT_TRACKER_ICON);

    // Schedule State (new Protocol Rules)
    const [scheduleType, setScheduleType] = useState<ScheduleType>(initialData?.scheduleType || 'DAILY');
    const [scheduleDays, setScheduleDays] = useState<number[]>(initialData?.scheduleDays || []);
    const [timeBlock, setTimeBlock] = useState<TimeBlock>(initialData?.timeBlock || 'ANYTIME');

    // Legacy schedule parsing (for backward compatibility)
    let parsedSchedule: HabitSchedule = {};
    try {
        parsedSchedule = initialData?.schedule ?
            (typeof initialData.schedule === 'string' ? JSON.parse(initialData.schedule) : initialData.schedule)
            : {};
    } catch (e) {
        console.error('Failed to parse initial schedule', e);
    }
    const initialSchedule = parsedSchedule;
    const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'custom'>(initialSchedule.frequency || 'daily');
    const [daysOfWeek, setDaysOfWeek] = useState<number[]>(initialSchedule.daysOfWeek || [0, 1, 2, 3, 4, 5, 6]);
    const [logLimit, setLogLimit] = useState<'unlimited' | 'daily'>(initialSchedule.logLimit || 'unlimited');

    const [subvariables, setSubvariables] = useState<HabitSubvariable[]>(initialData?.subvariables || []);

    const continueWithTemplate = () => {
        if (!selectedTemplate) return;
        setName(selectedTemplate.name);
        setDescription(selectedTemplate.description ?? '');
        setColor(selectedTemplate.color);
        setIcon(selectedTemplate.icon);
        const schedule = selectedTemplate.defaultSchedule;
        if (schedule?.frequency) setFrequency(schedule.frequency);
        if (schedule?.daysOfWeek) setDaysOfWeek(schedule.daysOfWeek);
        if (schedule?.logLimit) setLogLimit(schedule.logLimit);
        setSubvariables(selectedTemplate.subvariableTemplate ?? []);
        setCreationStep('details');
    };

    const addSubvariable = (type: SubvariableType) => {
        let metadata = {};
        if (type === SubvariableType.SCALE_0_10) {
            metadata = { labels: [t('dashboard.habitForm.lowLabel'), t('dashboard.habitForm.highLabel')] };
        } else if (type === SubvariableType.CATEGORY) {
            metadata = { options: [t('dashboard.habitForm.option1'), t('dashboard.habitForm.option2')] };
        }

        setSubvariables([
            ...subvariables,
            {
                name: '',
                type,
                unit: '',
                prompt: '',
                goalDirection: 'NEUTRAL' as GoalDirection,
                metadata,
                order: subvariables.length
            }
        ]);
    };

    const removeSubvariable = (index: number) => {
        setSubvariables(subvariables.filter((_, i) => i !== index));
    };

    const updateSubvariable = (index: number, field: string, value: unknown) => {
        const newSubs = [...subvariables];
        newSubs[index] = { ...newSubs[index], [field]: value };
        setSubvariables(newSubs);
    };

    const updateSubvariableMetadata = (index: number, key: string, value: unknown) => {
        const newSubs = [...subvariables];
        newSubs[index] = {
            ...newSubs[index],
            metadata: { ...newSubs[index].metadata, [key]: value }
        };
        setSubvariables(newSubs);
    };


    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        // Legacy schedule object (for backward compatibility)
        const schedule = {
            frequency,
            daysOfWeek: frequency === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : daysOfWeek,
            logLimit
        };

        const body: HabitFormData = {
            name,
            description,
            color,
            icon,
            // New Protocol Rules fields
            scheduleType,
            scheduleDays: scheduleType === 'WEEKLY' ? scheduleDays : [],
            timeBlock,
            // Legacy (backward compat)
            schedule,
            subvariables: subvariables.map((s) => ({
                id: s.id, // Include ID if editing
                name: s.name,
                type: s.type,
                unit: s.unit,
                prompt: s.prompt || null,
                goalDirection: s.goalDirection || 'NEUTRAL',
                metadata: s.metadata ? (typeof s.metadata === 'string' ? JSON.parse(s.metadata) : s.metadata) : {},
                order: s.order
            }))
        };

        if (!initialData && selectedTemplate) {
            if (selectedTemplate.templateOrigin) {
                body.templateOrigin = selectedTemplate.templateOrigin;
            } else {
                body.templateId = selectedTemplate.id;
            }
        }

        onSubmit(body);
    };

    const colors = ['#ef4444', '#f97316', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef', '#f43f5e', '#64748b'];
    const icons = Object.keys(TRACKER_ICONS);
    const weekDays = [
        { label: t('dashboard.weekday.sun'), value: 0 },
        { label: t('dashboard.weekday.mon'), value: 1 },
        { label: t('dashboard.weekday.tue'), value: 2 },
        { label: t('dashboard.weekday.wed'), value: 3 },
        { label: t('dashboard.weekday.thu'), value: 4 },
        { label: t('dashboard.weekday.fri'), value: 5 },
        { label: t('dashboard.weekday.sat'), value: 6 },
    ];

    if (!initialData && creationStep === 'template') {
        return (
            <section className="space-y-6">
                <div className="space-y-2">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">{t('habits.new.chooseTitle')}</h2>
                    <p className="max-w-prose text-[var(--text-secondary)]">{t('habits.new.chooseBody')}</p>
                </div>
                <TemplateSelector onSelect={setSelectedTemplate} selectedTemplate={selectedTemplate} />
                <div className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-5 sm:flex-row">
                    <Button type="button" disabled={!selectedTemplate} onClick={continueWithTemplate}>
                        {t('habits.new.continueWithTemplate')}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            setSelectedTemplate(null);
                            setCreationStep('details');
                        }}
                    >
                        {t('habits.new.startBlank')}
                    </Button>
                </div>
            </section>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-8">
            {/* Basic Info */}
            <section className="space-y-4">
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">{t('dashboard.habitForm.basicInfo')}</h3>

                <Input
                    label={t('dashboard.habitForm.nameLabel')}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('dashboard.habitForm.namePlaceholder')}
                    required
                />

                <Input
                    label={t('dashboard.habitForm.descriptionLabel')}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t('dashboard.habitForm.descriptionPlaceholder')}
                />

                <div className="space-y-2">
                    <label className="label-mono">{t('dashboard.habitForm.scheduleType')}</label>
                    <div className="flex gap-2 flex-wrap">
                        {([
                            { value: 'DAILY', label: t('dashboard.habitForm.scheduleEveryDay') },
                            { value: 'WEEKLY', label: t('dashboard.habitForm.scheduleSpecificDays') },
                            { value: 'ADHOC', label: t('dashboard.habitForm.scheduleAdhoc') }
                        ] as const).map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => setScheduleType(opt.value)}
                                className={cn(
                                    "px-4 py-2 rounded-[var(--radius-card)] text-sm font-medium pressable border",
                                    scheduleType === opt.value
                                        ? "bg-[var(--color-accent-light)] border-[var(--color-accent)] text-[var(--color-accent-hover)]"
                                        : "bg-[var(--color-control-bg)] border-[var(--color-control-border)] text-[var(--text-secondary)] hover:bg-[var(--color-control-bg-hover)]"
                                )}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                    {scheduleType === 'ADHOC' && (
                        <p className="text-xs text-[var(--text-tertiary)] mt-1">
                            {t('dashboard.habitForm.adhocNote')}
                        </p>
                    )}

                    {scheduleType === 'WEEKLY' && (
                        <div className="flex gap-2 mt-2">
                            {weekDays.map((day) => (
                                <button
                                    key={day.value}
                                    type="button"
                                    onClick={() => {
                                        if (scheduleDays.includes(day.value)) {
                                            setScheduleDays(scheduleDays.filter(d => d !== day.value));
                                        } else {
                                            setScheduleDays([...scheduleDays, day.value]);
                                        }
                                    }}
                                    className={cn(
                                        "h-10 w-10 rounded-full flex items-center justify-center text-sm font-medium pressable border",
                                        scheduleDays.includes(day.value)
                                            ? "bg-[var(--color-accent)] border-[var(--color-accent)] text-[var(--color-on-accent)]"
                                            : "bg-[var(--color-control-bg)] border-[var(--color-control-border)] text-[var(--text-secondary)] hover:bg-[var(--color-control-bg-hover)]"
                                    )}
                                >
                                    {day.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="space-y-2">
                    <label className="label-mono">{t('dashboard.habitForm.timeBlock')}</label>
                    <div className="flex gap-2 flex-wrap">
                        {([
                            { value: 'MORNING', label: t('dashboard.today.block.morning') },
                            { value: 'AFTERNOON', label: t('dashboard.today.block.afternoon') },
                            { value: 'EVENING', label: t('dashboard.today.block.evening') },
                            { value: 'ANYTIME', label: t('dashboard.today.block.anytime') }
                        ] as const).map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => setTimeBlock(opt.value)}
                                className={cn(
                                    "px-3 py-2 rounded-[var(--radius-card)] text-sm font-medium pressable border",
                                    timeBlock === opt.value
                                        ? "bg-[var(--color-accent-light)] border-[var(--color-accent)] text-[var(--color-accent-hover)]"
                                        : "bg-[var(--color-control-bg)] border-[var(--color-control-border)] text-[var(--text-secondary)] hover:bg-[var(--color-control-bg-hover)]"
                                )}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>


                <div className="space-y-2">
                    <label className="label-mono">{t('dashboard.habitForm.logLimit')}</label>
                    <div className="flex gap-2">
                        {(['unlimited', 'daily'] as const).map((limit) => (
                            <button
                                key={limit}
                                type="button"
                                onClick={() => setLogLimit(limit)}
                                className={cn(
                                    "px-4 py-2 rounded-[var(--radius-card)] text-sm font-medium pressable border",
                                    logLimit === limit
                                        ? "bg-[var(--color-accent-light)] border-[var(--color-accent)] text-[var(--color-accent-hover)]"
                                        : "bg-[var(--color-control-bg)] border-[var(--color-control-border)] text-[var(--text-secondary)] hover:bg-[var(--color-control-bg-hover)]"
                                )}
                            >
                                {limit === 'unlimited' ? t('dashboard.habitForm.unlimited') : t('dashboard.habitForm.onceDaily')}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="label-mono">{t('dashboard.habitForm.color')}</label>
                    <div className="flex flex-wrap gap-2">
                        {colors.map(c => (
                            <button
                                key={c}
                                type="button"
                                onClick={() => setColor(c)}
                                className={cn(
                                    "h-8 w-8 rounded-full pressable",
                                    color === c ? "ring-2 ring-offset-2 ring-[var(--text-primary)] scale-110" : "hover:scale-105"
                                )}
                                style={{ backgroundColor: c }}
                            />
                        ))}
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="label-mono">{t('dashboard.habitForm.icon')}</label>
                    <div className="flex flex-wrap gap-2">
                        {icons.map(i => (
                            <button
                                key={i}
                                type="button"
                                onClick={() => setIcon(i)}
                                className={cn(
                                    "h-11 w-11 rounded-[var(--radius-card)] flex items-center justify-center transition-colors border",
                                    resolveTrackerIcon(icon) === TRACKER_ICONS[i]
                                        ? "bg-[var(--color-accent-light)] border-[var(--color-accent)]"
                                        : "bg-[var(--color-control-bg)] border-[var(--color-control-border)] hover:bg-[var(--color-control-bg-hover)]"
                                )}
                                aria-label={i.replace(/-/g, ' ')}
                                title={i.replace(/-/g, ' ')}
                                aria-pressed={resolveTrackerIcon(icon) === TRACKER_ICONS[i]}
                            >
                                <TrackerIcon value={i} className="h-5 w-5" />
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            {/* Subvariables */}
            <section className="space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] flex items-center gap-1">
                        {t('dashboard.habitForm.metricsTitle')}
                        <InfoTooltip text={t('dashboard.habitForm.metricsTooltip')} />
                    </h3>
                </div>
                <p className="text-xs text-[var(--text-tertiary)]">
                    {t('dashboard.habitForm.metricsBodyBefore')}<strong>{t('dashboard.habitForm.metricsBodyInputs')}</strong>{t('dashboard.habitForm.metricsBodyMiddle')}<strong>{t('dashboard.habitForm.metricsBodyOutputs')}</strong>{t('dashboard.habitForm.metricsBodyAfter')}
                </p>

                <div className="space-y-3">
                    {subvariables.map((sub, index) => (
                        <Card key={index} className="p-4 flex gap-4 items-start relative group">
                            <div className="mt-3 text-[var(--text-tertiary)]">
                                <GripVertical className="h-5 w-5" suppressHydrationWarning />
                            </div>

                            <div className="flex-1 space-y-3">
                                <div className="flex gap-3">
                                    <Input
                                        placeholder={t('dashboard.habitForm.metricName')}
                                        value={sub.name}
                                        onChange={(e) => updateSubvariable(index, 'name', e.target.value)}
                                        className="flex-1"
                                        required
                                    />
                                    <div className="w-32">
                                        <select
                                            value={sub.type}
                                            onChange={(e) => updateSubvariable(index, 'type', e.target.value)}
                                            className="h-10 w-full rounded-[var(--radius-card)] border border-[var(--color-control-border)] px-3 text-sm bg-[var(--color-control-bg)] text-[var(--text-primary)] focus:bg-[var(--color-control-bg-focus)] focus:ring-2 focus:ring-[var(--color-accent)] outline-none"
                                        >
                                            <option value="NUMERIC">{t('dashboard.habitForm.typeNumeric')}</option>
                                            <option value="SCALE_0_10">{t('dashboard.habitForm.typeScale')}</option>
                                            <option value="BOOLEAN">{t('dashboard.habitForm.typeBoolean')}</option>
                                            <option value="CATEGORY">{t('dashboard.habitForm.typeCategory')}</option>
                                        </select>
                                    </div>
                                </div>

                                {sub.type === 'NUMERIC' && (
                                    <Input
                                        placeholder={t('dashboard.habitForm.unitPlaceholder')}
                                        value={sub.unit || ''}
                                        onChange={(e) => updateSubvariable(index, 'unit', e.target.value)}
                                    />
                                )}

                                {sub.type === 'CATEGORY' && (
                                    <div className="space-y-2">
                                        <label className="text-xs font-medium text-[var(--text-secondary)]">{t('dashboard.habitForm.optionsLabel')}</label>
                                        <Input
                                            placeholder={t('dashboard.habitForm.optionsPlaceholder')}
                                            value={sub.metadata?.options?.join(', ') || ''}
                                            onChange={(e) => updateSubvariableMetadata(index, 'options', e.target.value.split(',').map((s: string) => s.trim()))}
                                        />
                                    </div>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => removeSubvariable(index)}
                                className="p-2 text-[var(--text-tertiary)] hover:text-[var(--color-error)] transition-colors"
                            >
                                <Trash2 className="h-5 w-5" suppressHydrationWarning />
                            </button>
                        </Card>
                    ))}
                </div>

                <div className="flex gap-2 flex-wrap">
                    <Button type="button" variant="secondary" size="sm" onClick={() => addSubvariable(SubvariableType.NUMERIC)}>
                        <Plus className="h-4 w-4 mr-1" suppressHydrationWarning /> {t('dashboard.habitForm.typeNumeric')}
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => addSubvariable(SubvariableType.SCALE_0_10)}>
                        <Plus className="h-4 w-4 mr-1" suppressHydrationWarning /> {t('dashboard.habitForm.typeScale')}
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => addSubvariable(SubvariableType.BOOLEAN)}>
                        <Plus className="h-4 w-4 mr-1" suppressHydrationWarning /> {t('dashboard.habitForm.typeBoolean')}
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => addSubvariable(SubvariableType.CATEGORY)}>
                        <Plus className="h-4 w-4 mr-1" suppressHydrationWarning /> {t('dashboard.habitForm.typeCategory')}
                    </Button>
                </div>

                {subvariables.length === 1 && (
                    <p className="text-xs text-[var(--color-amber)] bg-[var(--color-amber)]/10 p-2 rounded-[var(--radius-card)]">
                        {t('dashboard.habitForm.tip')}
                    </p>
                )}
            </section>

            <div className="pt-6 border-t border-[var(--color-border)]">
                <Button type="submit" size="lg" className="w-full" isLoading={isSubmitting}>
                    {t('dashboard.habitForm.save')}
                </Button>
            </div>
        </form>
    );
};
