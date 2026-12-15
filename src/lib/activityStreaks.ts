import { differenceInCalendarDays, format, parseISO, subDays } from 'date-fns';
import type { ActivityDay } from '@/types';

export function calculateActivityStreaks(days: ActivityDay[]) {
    const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
    const active = (day: ActivityDay) => day.entriesCount > 0 || day.completionPct > 0;
    let best = 0;
    let run = 0;
    let previous: Date | null = null;
    for (const day of sorted) {
        const date = parseISO(day.date);
        run = active(day) ? (previous && differenceInCalendarDays(date, previous) === 1 ? run + 1 : 1) : 0;
        best = Math.max(best, run);
        previous = date;
    }
    const byDate = new Map(sorted.map(day => [day.date, day]));
    const last = sorted.at(-1);
    let cursor = last ? parseISO(last.date) : null;
    if (last && !active(last)) cursor = subDays(cursor!, 1);
    let current = 0;
    while (cursor) {
        const day = byDate.get(format(cursor, 'yyyy-MM-dd'));
        if (!day || !active(day)) break;
        current++;
        cursor = subDays(cursor, 1);
    }
    return { activeDays: sorted.filter(active).length, current, best };
}
