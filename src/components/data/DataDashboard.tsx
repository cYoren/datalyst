'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { TrackerIcon } from '@/components/ui/TrackerIcon';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EntryEditForm, type EntryEditFormProps } from '@/components/forms/EntryEditForm';
import { format } from 'date-fns';
import { buildDailyRows, isSummedVariable } from '@/lib/dailyChart';
import { connectedAppName } from '@/lib/connected-apps';
import { DotAreaChart } from '@/components/charts/DotAreaChart';
import { cn } from '@/lib/utils';
import { chart } from '@/lib/chartTheme';
import {
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    BarChart,
    Bar,
} from 'recharts';
import { Download, Pen, ChartColumn, CirclePlus, ChevronLeft, ChevronRight, CalendarDays, X } from 'lucide-react';
import Link from 'next/link';
import { useI18n, useT } from '@/i18n/client';

const TYPE_LABELS: Record<string, string> = {
    NUMERIC: 'data.type.numeric',
    SCALE_0_10: 'data.type.scale',
    BOOLEAN: 'data.type.boolean',
    CATEGORY: 'data.type.category',
};

interface DashboardSubvariableEntry {
    subvariableId: string;
    numericValue: number;
    rawValue?: string;
}

interface DashboardEntry {
    id: string;
    habitId: string;
    logicalDate: string;
    note?: string;
    subvariableEntries: DashboardSubvariableEntry[];
}

type DashboardHabit = EntryEditFormProps['entry']['habit'];
type DashboardSubvariable = DashboardHabit['subvariables'][number];

interface ChartPoint {
    date: string;
    fullDate: string;
    [key: string]: string | number | null;
}

interface DataDashboardProps {
    habits: DashboardHabit[];
    entries: DashboardEntry[];
    onRefresh?: () => void;
    focusDate?: string | null;
    openEditOnLoad?: boolean;
}

const PAGE_SIZE = 50;

export function DataDashboard({ habits, entries, onRefresh, focusDate, openEditOnLoad = false }: DataDashboardProps) {
    const { dateLocale } = useI18n();
    const t = useT();
    const initialHabitId = useMemo(() => {
        if (!focusDate) return habits[0]?.id || '';

        const firstHabitWithEntry = habits.find((habit) =>
            entries.some((entry) =>
                entry.habitId === habit.id &&
                format(new Date(entry.logicalDate), 'yyyy-MM-dd') === focusDate
            )
        );

        return firstHabitWithEntry?.id || habits[0]?.id || '';
    }, [focusDate, habits, entries]);

    const [selectedHabitId, setSelectedHabitId] = useState<string>(initialHabitId);
    const [editingEntry, setEditingEntry] = useState<EntryEditFormProps['entry'] | null>(null);
    const [page, setPage] = useState(0);
    const [dateFilter, setDateFilter] = useState<string>(focusDate || '');
    const [contextMessage, setContextMessage] = useState<string | null>(null);
    const [mobileSubvariableId, setMobileSubvariableId] = useState<string>('');
    const [isMobileView, setIsMobileView] = useState<boolean>(() => (
        typeof window !== 'undefined' ? window.innerWidth < 640 : false
    ));
    const [showHistory, setShowHistory] = useState(Boolean(focusDate && openEditOnLoad));
    const hasHandledOpenEditRef = useRef(false);
    const firstEditButtonRef = useRef<HTMLButtonElement | null>(null);

    const selectedHabit = habits.find(h => h.id === selectedHabitId);


    useEffect(() => {
        if (typeof window === 'undefined') return;

        const media = window.matchMedia('(max-width: 639px)');
        const updateMobileState = () => setIsMobileView(media.matches);
        updateMobileState();

        if (typeof media.addEventListener === 'function') {
            media.addEventListener('change', updateMobileState);
            return () => media.removeEventListener('change', updateMobileState);
        }

        media.addListener(updateMobileState);
        return () => media.removeListener(updateMobileState);
    }, []);

    const habitEntries = useMemo(() => {
        if (!selectedHabitId) return [];
        return entries
            .filter(e => e.habitId === selectedHabitId)
            .sort((a, b) => new Date(a.logicalDate).getTime() - new Date(b.logicalDate).getTime());
    }, [selectedHabitId, entries]);

    const visibleEntries = useMemo(() => {
        if (!dateFilter) return habitEntries;

        return habitEntries.filter(entry => (
            format(new Date(entry.logicalDate), 'yyyy-MM-dd') === dateFilter
        ));
    }, [habitEntries, dateFilter]);

    const allEntriesForDate = useMemo(() => {
        if (!dateFilter) return [];
        return entries.filter((entry) => (
            format(new Date(entry.logicalDate), 'yyyy-MM-dd') === dateFilter
        ));
    }, [entries, dateFilter]);

    const activeMobileSubvariableId = selectedHabit?.subvariables.some((sub) => sub.id === mobileSubvariableId)
        ? mobileSubvariableId
        : selectedHabit?.subvariables[0]?.id || '';

    const chartSubvariables = useMemo(() => {
        if (!selectedHabit?.subvariables?.length) return [];
        if (!isMobileView) return selectedHabit.subvariables;

        return selectedHabit.subvariables.filter((sub) => sub.id === activeMobileSubvariableId);
    }, [activeMobileSubvariableId, isMobileView, selectedHabit]);

    const shouldRenderHistoryTable = showHistory || !!dateFilter;

    const changeDateFilter = (date: string) => {
        hasHandledOpenEditRef.current = true;
        setDateFilter(date);
        setContextMessage(null);
        setPage(0);
    };

    useEffect(() => {
        if (!openEditOnLoad || !focusDate || dateFilter !== focusDate || hasHandledOpenEditRef.current) return;

        const timeoutId = window.setTimeout(() => {
            if (allEntriesForDate.length === 0) {
                setContextMessage(t('data.table.emptyForDate', { date: dateFilter }));
                hasHandledOpenEditRef.current = true;
                return;
            }

            if (allEntriesForDate.length === 1) {
                const [entry] = allEntriesForDate;
                const entryHabit = habits.find((habit) => habit.id === entry.habitId);

                if (entryHabit) {
                    setSelectedHabitId(entryHabit.id);
                    setContextMessage(t('data.context.openedEntry', { date: dateFilter }));
                    setEditingEntry({
                        ...entry,
                        habit: entryHabit,
                    });
                    hasHandledOpenEditRef.current = true;
                    return;
                }
            }

            setContextMessage(t('data.context.multipleEntries', {
                count: allEntriesForDate.length,
                date: dateFilter,
            }));
            hasHandledOpenEditRef.current = true;
            firstEditButtonRef.current?.focus();
        }, 0);

        return () => window.clearTimeout(timeoutId);
    }, [allEntriesForDate, dateFilter, focusDate, habits, openEditOnLoad, t]);

    // A dose tracker logs several entries a day; its day is their total, so it gets
    // one row per day instead of one point per entry.
    const usesDailyTotals = useMemo(
        () => (selectedHabit?.subvariables ?? []).some((sub: DashboardSubvariable) => isSummedVariable(sub)),
        [selectedHabit]
    );

    const chartData = useMemo(() => {
        if (usesDailyTotals && selectedHabit) {
            return buildDailyRows(visibleEntries, selectedHabit.subvariables) as ChartPoint[];
        }

        return visibleEntries.map(entry => {
            const dataPoint: ChartPoint = {
                date: format(new Date(entry.logicalDate), 'MM/dd', { locale: dateLocale }),
                fullDate: format(new Date(entry.logicalDate), "MMM dd", { locale: dateLocale }),
            };

            entry.subvariableEntries.forEach((sub: DashboardSubvariableEntry) => {
                const subDef = selectedHabit?.subvariables.find((s: DashboardSubvariable) => s.id === sub.subvariableId);
                if (subDef) {
                    if (subDef.type === 'CATEGORY') {
                        dataPoint[subDef.name] = sub.rawValue ?? null;
                    } else {
                        dataPoint[subDef.name] = sub.numericValue;
                    }
                }
            });
            return dataPoint;
        });
    }, [usesDailyTotals, visibleEntries, selectedHabit, dateLocale]);

    // The house chart takes plain points: one per day, plus a handful of dates for
    // the axis so the labels never collide. Built per subvariable, because a habit
    // can hold several numbers and each card shows its own.
    const trendFor = useMemo(() => {
        const trends = new Map<string, { points: Array<{ x: number; y: number }>; labels: Array<{ x: number; text: string }>; mean: number | null }>();

        for (const sub of selectedHabit?.subvariables ?? []) {
            if (sub.type !== 'NUMERIC' && sub.type !== 'SCALE_0_10') continue;

            const points = chartData
                .map((row, index) => ({
                    x: index,
                    y: typeof row[sub.name] === 'number' ? Number(row[sub.name]) : null,
                }))
                .filter((point): point is { x: number; y: number } => point.y !== null);

            const step = Math.max(1, Math.ceil(chartData.length / 5));
            const labels = chartData
                .map((row, index) => ({ index, text: String(row.date ?? '') }))
                .filter(({ index }) => index % step === 0 || index === chartData.length - 1)
                // A forced last label can land on the step label before it.
                .filter(({ index }, position, all) => (
                    position === all.length - 1 || all[position + 1].index - index > step * 0.6
                ))
                .map(({ index, text }) => ({ x: index, text }));

            const mean = points.length > 0 ? points.reduce((total, point) => total + point.y, 0) / points.length : null;
            trends.set(sub.id, { points, labels, mean });
        }

        return trends;
    }, [chartData, selectedHabit]);

    const getCategoryChartData = (sub: DashboardSubvariable) => {
        const frequency = new Map<string, number>();

        visibleEntries.forEach((entry) => {
            const subEntry = entry.subvariableEntries.find((item: DashboardSubvariableEntry) => item.subvariableId === sub.id);
            if (!subEntry) return;

            const raw = subEntry.rawValue || String(subEntry.numericValue);
            frequency.set(raw, (frequency.get(raw) || 0) + 1);
        });

        return Array.from(frequency.entries()).map(([category, count]) => ({ category, count }));
    };

    const handleEditSuccess = () => {
        setEditingEntry(null);
        if (onRefresh) {
            onRefresh();
        } else {
            window.location.reload();
        }
    };

    const measuredBy = connectedAppName((selectedHabit as { createdByAppId?: string | null } | undefined)?.createdByAppId);

    if (!selectedHabit) {
        return (
            <div className="text-center py-12 space-y-4">
                <ChartColumn className="h-12 w-12 mx-auto text-[var(--text-tertiary)] opacity-50" suppressHydrationWarning />
                <div>
                    <p className="text-[var(--text-secondary)] font-medium">{t('data.empty.noTrackersTitle')}</p>
                    <p className="text-sm text-[var(--text-tertiary)] mt-1">
                        {t('data.empty.noTrackersBody')}
                    </p>
                </div>
                <Link
                    href="/habits/new"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--color-accent)] text-[var(--color-on-accent)] rounded-[var(--radius-button)] text-sm font-medium hover:bg-[var(--color-accent-hover)] transition-colors"
                >
                    <CirclePlus className="h-4 w-4" suppressHydrationWarning />
                    {t('app.nav.createTracker')}
                </Link>
            </div>
        );
    }

    const handleExportCSV = () => {
        if (!selectedHabit || visibleEntries.length === 0) return;

        const headers = [t('data.table.date'), t('data.table.note'), ...selectedHabit.subvariables.map((s: DashboardSubvariable) => s.name)];

        const rows = visibleEntries.map(entry => {
            const date = format(new Date(entry.logicalDate), 'yyyy-MM-dd');
            const note = entry.note ? `"${entry.note.replace(/"/g, '""')}"` : '';

            const subValues = selectedHabit.subvariables.map((sub: DashboardSubvariable) => {
                const subEntry = entry.subvariableEntries.find((s: DashboardSubvariableEntry) => s.subvariableId === sub.id);
                if (!subEntry) return '';
                return subEntry.rawValue || subEntry.numericValue;
            });

            return [date, note, ...subValues].join(',');
        });

        const csvContent = [headers.join(','), ...rows].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `${selectedHabit.name}_export.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="space-y-8">
            {/* Habit Selector */}
            <div className="flex flex-wrap gap-2 pb-4 border-b border-[var(--color-border)]">
                {habits.map(habit => (
                    <button
                        key={habit.id}
                        onClick={() => { setSelectedHabitId(habit.id); setPage(0); }}
                        className={`px-4 py-2 rounded-[var(--radius-button)] text-sm font-medium pressable ${selectedHabitId === habit.id
                            ? 'border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] text-[var(--color-on-accent)]'
                            : 'border border-[var(--color-border-hover)] text-[var(--text-secondary)] hover:border-[var(--color-text-primary)] hover:text-[var(--text-primary)]'
                            }`}
                    >
                        <TrackerIcon value={habit.icon} className="mr-2 inline h-4 w-4 -mt-0.5" />
                        {habit.name}
                    </button>
                ))}
            </div>

            {/* An app's tracker is not something the person logs, so say who measured it. */}
            {measuredBy && (
                <p className="-mt-6 text-xs text-[var(--text-tertiary)]" data-testid="measured-by">
                    {t('data.measuredBy', { app: measuredBy })}
                </p>
            )}

            {/* Date filter */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="label-mono inline-flex items-center gap-2">
                    <CalendarDays className="h-4 w-4" suppressHydrationWarning />
                    {t('data.focusDate')}
                </div>

                <div className="flex items-center gap-2">
                    <input
                        type="date"
                        value={dateFilter}
                        onChange={(e) => changeDateFilter(e.target.value)}
                        className="h-11 rounded-[var(--radius-input)] border border-[var(--color-control-border)] bg-[var(--color-control-bg)] px-3 text-sm text-[var(--text-primary)]"
                    />
                    {dateFilter && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => changeDateFilter('')}
                        >
                            <X className="h-4 w-4 mr-1" suppressHydrationWarning />
                            {t('data.clear')}
                        </Button>
                    )}
                </div>
            </div>

            {dateFilter && contextMessage && (
                <div className="rounded-[var(--radius-input)] bg-[var(--color-bg-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]" role="status" aria-live="polite">
                    {contextMessage}
                </div>
            )}

            {/* Charts Section */}
            {selectedHabit.subvariables.length > 1 && (
                <div className="sm:hidden">
                    <p className="label-mono mb-2">{t('data.chartVariable')}</p>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                        {selectedHabit.subvariables.map((sub: DashboardSubvariable) => (
                            <button
                                key={`mobile-var-${sub.id}`}
                                type="button"
                                onClick={() => setMobileSubvariableId(sub.id)}
                                className={cn(
                                    "min-h-[44px] shrink-0 rounded-[var(--radius-button)] border px-3 py-2 text-xs font-medium transition-colors",
                                    activeMobileSubvariableId === sub.id
                                        ? "border-[var(--color-text-primary)] bg-[var(--color-text-primary)] text-[var(--color-on-accent)]"
                                        : "border-[var(--color-border-hover)] bg-transparent text-[var(--text-secondary)]"
                                )}
                            >
                                {sub.name}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <div className="grid gap-8">
                {chartSubvariables.map((sub: DashboardSubvariable) => (
                    <Card
                        key={sub.id}
                        className="p-6 paper-lift shadow-[var(--shadow-card)]"
                    >
                        <h3 className="text-lg font-semibold mb-6 text-[var(--text-primary)] font-display flex items-center gap-2">
                            {sub.name}
                            <span className="text-xs font-normal text-[var(--text-tertiary)] px-2 py-1 bg-[var(--color-bg-subtle)] rounded-[var(--radius-input)] font-body">
                                {TYPE_LABELS[sub.type] ? t(TYPE_LABELS[sub.type]) : sub.type}
                            </span>
                        </h3>

                        <div className="h-[300px] w-full">
                            {(sub.type === 'NUMERIC' || sub.type === 'SCALE_0_10') && (() => {
                                const trend = trendFor.get(sub.id);
                                if (!trend || trend.points.length === 0) {
                                    return (
                                        <p className="flex h-full items-center justify-center text-sm text-[var(--text-tertiary)]">
                                            {t('data.noValues')}
                                        </p>
                                    );
                                }
                                return (
                                    <DotAreaChart
                                        series={[{ id: sub.name, color: chart.tealRgb, points: trend.points }]}
                                        min={0}
                                        max={Math.max(1, trend.points.length - 1)}
                                        yMax={sub.type === 'SCALE_0_10' ? 10 : undefined}
                                        height={300}
                                        axisLabels={trend.labels}
                                        rules={trend.mean === null ? [] : [{ y: trend.mean, label: t('data.averageShort', { value: trend.mean.toFixed(1) }) }]}
                                        ariaLabel={t('data.chartAria', {
                                            name: sub.name,
                                            count: trend.points.length,
                                            average: trend.mean === null ? t('data.averageUnknown') : trend.mean.toFixed(1),
                                        })}
                                    />
                                );
                            })()}

                            {sub.type === 'BOOLEAN' && (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={chartData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                                        <XAxis dataKey="date" stroke={chart.axis} tick={chart.tick} tickLine={false} axisLine={false} />
                                        <Tooltip
                                            cursor={chart.tooltipCursor}
                                            contentStyle={chart.tooltip}
                                        />
                                        <Bar dataKey={sub.name} fill={chart.teal} radius={[2, 2, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}

                            {sub.type === 'CATEGORY' && (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={getCategoryChartData(sub)}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                                        <XAxis dataKey="category" stroke={chart.axis} tick={chart.tick} tickLine={false} axisLine={false} />
                                        <YAxis stroke={chart.axis} tick={chart.tick} tickLine={false} axisLine={false} />
                                        <Tooltip
                                            cursor={chart.tooltipCursor}
                                            contentStyle={chart.tooltip}
                                        />
                                        <Bar dataKey="count" fill={chart.teal} radius={[2, 2, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </Card>
                ))}
            </div>

            {/* Data Table */}
            {!shouldRenderHistoryTable ? (
                <Card className="p-4 bg-[var(--color-bg-card)]">
                    <p className="text-sm text-[var(--text-secondary)]">{t('data.history.hint')}</p>
                    <button
                        type="button"
                        onClick={() => setShowHistory(true)}
                        className="mt-3 min-h-[44px] rounded-[var(--radius-button)] bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-[var(--color-on-accent)] hover:bg-[var(--color-accent-hover)]"
                    >
                        {t('data.history.show')}
                    </button>
                </Card>
            ) : (
                <Card className="overflow-hidden shadow-[var(--shadow-card)] paper-lift">
                    <div className="p-6 border-b border-[var(--color-border)] flex justify-between items-center">
                        <h3 className="text-lg font-semibold text-[var(--text-primary)] font-display">{t('data.history.title')}</h3>
                        <div className="flex items-center gap-2">
                            {!dateFilter && (
                                <Button variant="ghost" size="sm" onClick={() => setShowHistory(false)}>
                                    {t('data.history.hide')}
                                </Button>
                            )}
                            <Button variant="outline" size="sm" onClick={handleExportCSV}>
                                <Download className="h-4 w-4 mr-2" suppressHydrationWarning />
                                {t('data.history.export')}
                            </Button>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-[var(--text-tertiary)] bg-[var(--color-bg-subtle)] font-display">
                                <tr>
                                    <th className="px-6 py-3 font-medium">{t('data.table.date')}</th>
                                    {selectedHabit.subvariables.map((sub: DashboardSubvariable) => (
                                        <th key={sub.id} className="px-6 py-3 font-medium">{sub.name}</th>
                                    ))}
                                    <th className="px-6 py-3 font-medium">{t('data.table.note')}</th>
                                    <th className="px-6 py-3 font-medium w-16">{t('common.actions.edit')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--color-border)]">
                                {visibleEntries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((entry, index) => (
                                    <tr key={entry.id} className="bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-subtle)] transition-colors">
                                        <td className="px-6 py-4 font-medium text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                                            {format(new Date(entry.logicalDate), "MMM dd, yyyy", { locale: dateLocale })}
                                        </td>
                                        {selectedHabit.subvariables.map((sub: DashboardSubvariable) => {
                                            const subEntry = entry.subvariableEntries.find((s: DashboardSubvariableEntry) => s.subvariableId === sub.id);
                                            return (
                                                <td key={sub.id} className="px-6 py-4 text-[var(--text-secondary)] tabular-nums">
                                                    {subEntry
                                                        ? (subEntry.rawValue || subEntry.numericValue)
                                                        : '-'}
                                                </td>
                                            );
                                        })}
                                        <td className="px-6 py-4 text-[var(--text-secondary)] max-w-xs truncate">
                                            {entry.note || '-'}
                                        </td>
                                        <td className="px-6 py-4">
                                            <button
                                                ref={index === 0 ? firstEditButtonRef : undefined}
                                                onClick={() => setEditingEntry({
                                                    ...entry,
                                                    habit: selectedHabit
                                                })}
                                                className="h-11 w-11 rounded-[var(--radius-input)] hover:bg-[var(--color-bg-subtle)] text-[var(--text-tertiary)] hover:text-[var(--color-accent)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
                                                title={t('data.table.editEntry')}
                                                aria-label={t('data.table.editEntryAria', { date: format(new Date(entry.logicalDate), "yyyy-MM-dd") })}
                                            >
                                                <Pen className="h-4 w-4" suppressHydrationWarning />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                                {visibleEntries.length === 0 && (
                                    <tr>
                                        <td colSpan={selectedHabit.subvariables.length + 3} className="px-6 py-8 text-center text-[var(--text-tertiary)]">
                                            {dateFilter
                                                ? t('data.table.emptyForDate', { date: dateFilter })
                                                : t('data.table.emptyForTracker')}
                                            {dateFilter && (
                                                <div className="mt-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => changeDateFilter('')}
                                                        className="min-h-[44px] rounded-[var(--radius-button)] border border-[var(--color-border)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                                    >
                                                        {t('data.table.clearDateFilter')}
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {/* Pagination */}
            {shouldRenderHistoryTable && visibleEntries.length > PAGE_SIZE && (
                <div className="flex items-center justify-between px-2">
                    <span className="text-sm text-[var(--text-tertiary)] tabular-nums">
                        {t('data.pagination.range', {
                            start: page * PAGE_SIZE + 1,
                            end: Math.min((page + 1) * PAGE_SIZE, visibleEntries.length),
                            total: visibleEntries.length,
                        })}
                    </span>
                    <div className="flex gap-2">
                        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                            <ChevronLeft className="h-4 w-4" suppressHydrationWarning /> {t('data.pagination.prev')}
                        </Button>
                        <Button variant="outline" size="sm" disabled={(page + 1) * PAGE_SIZE >= visibleEntries.length} onClick={() => setPage(p => p + 1)}>
                            {t('common.actions.next')} <ChevronRight className="h-4 w-4" suppressHydrationWarning />
                        </Button>
                    </div>
                </div>
            )}

            {/* Entry Edit Modal */}
            <Modal
                isOpen={!!editingEntry}
                onClose={() => setEditingEntry(null)}
                title={t('data.table.editEntry')}
            >
                {editingEntry && (
                    <EntryEditForm
                        entry={editingEntry}
                        onSuccess={handleEditSuccess}
                        onCancel={() => setEditingEntry(null)}
                        onDelete={handleEditSuccess}
                    />
                )}
            </Modal>
        </div>
    );
}
