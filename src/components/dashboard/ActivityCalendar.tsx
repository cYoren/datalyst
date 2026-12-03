'use client';

import React, { useMemo, useState } from 'react';
import { addDays, addWeeks, format, parseISO, startOfWeek, subWeeks } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useActivityCalendar } from '@/lib/useActivityCalendar';
import { ActivityDay } from '@/types';
import { formatAppMonthDay, formatAppMonthDayYear, formatAppWeekday, useTranslations } from '@/lib/i18n';

interface ActivityCalendarProps {
    className?: string;
    onDayClick?: (day: ActivityDay) => void;
}

function getIntensityClass(intensity: number): string {
    if (intensity <= 0) return 'border-[var(--color-border)] bg-[var(--color-bg-subtle)]';
    if (intensity === 1) return 'border-[var(--color-teal)]/40 bg-[var(--color-teal)]/15';
    if (intensity === 2) return 'border-[var(--color-teal)]/50 bg-[var(--color-teal)]/40';
    if (intensity === 3) return 'border-[var(--color-teal)]/70 bg-[var(--color-teal)]/70';
    return 'border-[var(--color-teal)] bg-[var(--color-teal)]';
}

function calculateStreaks(days: ActivityDay[]) {
    const active = [...days]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((day) => day.entriesCount > 0 || day.completionPct > 0);

    let best = 0;
    let run = 0;
    for (const isActive of active) {
        run = isActive ? run + 1 : 0;
        best = Math.max(best, run);
    }

    let current = 0;
    for (let index = active.length - 1; index >= 0 && active[index]; index -= 1) current += 1;

    return { activeDays: active.filter(Boolean).length, current, best };
}

function emptyDay(date: Date): ActivityDay {
    return {
        date: format(date, 'yyyy-MM-dd'),
        completedTrackers: 0,
        scheduledTrackers: 0,
        completionPct: 0,
        entriesCount: 0,
        intensity: 0,
    };
}

export function ActivityCalendar({ className, onDayClick }: ActivityCalendarProps) {
    const t = useTranslations();
    const [weekOffset, setWeekOffset] = useState(0);
    const { days, isLoading } = useActivityCalendar(182);
    const dayByDate = useMemo(() => new Map(days.map((day) => [day.date, day])), [days]);
    const visibleDays = useMemo(() => {
        const today = new Date();
        const weekStart = startOfWeek(weekOffset < 0 ? subWeeks(today, Math.abs(weekOffset)) : addWeeks(today, weekOffset), { weekStartsOn: 1 });
        return Array.from({ length: 7 }, (_, index) => {
            const date = addDays(weekStart, index);
            return dayByDate.get(format(date, 'yyyy-MM-dd')) ?? emptyDay(date);
        });
    }, [dayByDate, weekOffset]);
    const stats = useMemo(() => calculateStreaks(days), [days]);
    const weekStart = parseISO(visibleDays[0].date);
    const weekEnd = parseISO(visibleDays[visibleDays.length - 1].date);

    return (
        <section className={cn('rounded-[var(--radius-card)] bg-[var(--color-bg-card)] p-4 shadow-[var(--shadow-card)] sm:p-6', className)}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('calendar.activity')}</h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{t('calendar.chooseDate')}</p>
                </div>
                <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <button
                        type="button"
                        onClick={() => setWeekOffset((current) => current - 1)}
                        className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-button)] border border-[var(--color-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        aria-label={t('calendar.previous')}
                    >
                        <ChevronLeft className="h-5 w-5" />
                    </button>
                    <p className="min-w-36 text-center text-sm font-medium text-[var(--text-primary)]">
                        {formatAppMonthDay(weekStart)} – {formatAppMonthDayYear(weekEnd)}
                    </p>
                    <button
                        type="button"
                        onClick={() => setWeekOffset((current) => current + 1)}
                        className="flex h-11 w-11 items-center justify-center rounded-[var(--radius-button)] border border-[var(--color-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        aria-label={t('calendar.next')}
                    >
                        <ChevronRight className="h-5 w-5" />
                    </button>
                </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-7" aria-label="Weekly check-in calendar">
                {visibleDays.map((day) => {
                    const date = parseISO(day.date);
                    const hasRecords = day.entriesCount > 0;
                    return (
                        <button
                            key={day.date}
                            type="button"
                            disabled={isLoading}
                            onClick={() => onDayClick?.(day)}
                            className={cn(
                                'flex min-h-[64px] items-center gap-3 rounded-[var(--radius-input)] border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] sm:min-h-[124px] sm:flex-col sm:items-start sm:justify-between',
                                getIntensityClass(day.intensity),
                                'hover:border-[var(--color-text-primary)] disabled:cursor-wait disabled:opacity-60'
                            )}
                            aria-label={`${formatAppWeekday(date)}, ${formatAppMonthDay(date)}. ${hasRecords ? t(day.entriesCount === 1 ? 'calendar.record' : 'calendar.records', { count: day.entriesCount }) : t('calendar.addRecords')}. ${t('calendar.openDate')}.`}
                        >
                            <span className="min-w-0">
                                <span className="block text-sm font-semibold text-[var(--text-primary)]">{formatAppWeekday(date)}</span>
                                <span className="block text-xs text-[var(--text-secondary)]">{formatAppMonthDay(date)}</span>
                            </span>
                            <span className="text-xs text-[var(--text-secondary)]">
                                {hasRecords ? t(day.entriesCount === 1 ? 'calendar.record' : 'calendar.records', { count: day.entriesCount }) : t('calendar.addRecords')}
                            </span>
                        </button>
                    );
                })}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-xs text-[var(--text-secondary)]">
                <div className="rounded-[var(--radius-input)] bg-[var(--color-bg-subtle)] p-3">
                    <span className="block text-[var(--text-tertiary)]">{t('calendar.activeDays')}</span>
                    <span className="mt-1 block text-base font-semibold tabular-nums text-[var(--text-primary)]">{stats.activeDays}</span>
                </div>
                <div className="rounded-[var(--radius-input)] bg-[var(--color-bg-subtle)] p-3">
                    <span className="block text-[var(--text-tertiary)]">{t('calendar.currentStreak')}</span>
                    <span className="mt-1 block text-base font-semibold tabular-nums text-[var(--text-primary)]">{stats.current}</span>
                </div>
                <div className="rounded-[var(--radius-input)] bg-[var(--color-bg-subtle)] p-3">
                    <span className="block text-[var(--text-tertiary)]">{t('calendar.bestStreak')}</span>
                    <span className="mt-1 block text-base font-semibold tabular-nums text-[var(--text-primary)]">{stats.best}</span>
                </div>
            </div>
        </section>
    );
}

export default ActivityCalendar;
