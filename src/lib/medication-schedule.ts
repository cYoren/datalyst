import { z } from 'zod';
import { doseTimeCandidates } from './dose-time';

const civilDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
});
const localMinute = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const timeZone = z.string().min(1).max(100).refine(value => {
    try { new Intl.DateTimeFormat('en', { timeZone: value }).format(0); return true; } catch { return false; }
});

/** Effective dates are inclusive civil dates in each version's selected time zone. */
export const medicationScheduleVersion = z.object({
    effectiveDate: civilDate,
    timeZone,
    weekdays: z.array(z.number().int().min(0).max(6)).max(7),
    times: z.array(localMinute).max(24),
}).strict().superRefine((value, context) => {
    // Empty weekdays and times together represent a stopped schedule version.
    if ((value.weekdays.length === 0) !== (value.times.length === 0)) context.addIssue({ code: 'custom', message: 'Weekdays and times must both be present or both be empty' });
    if (new Set(value.weekdays).size !== value.weekdays.length) context.addIssue({ code: 'custom', path: ['weekdays'], message: 'Duplicate weekday' });
    if (new Set(value.times).size !== value.times.length) context.addIssue({ code: 'custom', path: ['times'], message: 'Duplicate time' });
});

export const medicationScheduleHistory = z.array(medicationScheduleVersion).max(1000).superRefine((versions, context) => {
    for (let i = 1; i < versions.length; i++) {
        if (versions[i - 1].effectiveDate >= versions[i].effectiveDate) {
            context.addIssue({ code: 'custom', path: [i, 'effectiveDate'], message: 'Effective dates must be strictly increasing' });
        }
    }
});

export type MedicationScheduleVersion = z.infer<typeof medicationScheduleVersion>;
export type ScheduledLocalTime = { local: string; timeZone: string; candidates: string[]; resolution: 'unique' | 'gap' | 'ambiguous' };

/** Resolve one civil day without inventing an instant for a gap or repeated wall time. */
export function scheduleTimesForDay(history: MedicationScheduleVersion[], day: string): ScheduledLocalTime[] {
    const versions = medicationScheduleHistory.parse(history);
    const date = civilDate.parse(day);
    const version = [...versions].reverse().find(item => item.effectiveDate <= date);
    if (!version || !version.weekdays.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) return [];
    return [...version.times].sort().map(time => {
        const local = `${date}T${time}`;
        const candidates = doseTimeCandidates(local, version.timeZone);
        return { local, timeZone: version.timeZone, candidates, resolution: candidates.length === 0 ? 'gap' : candidates.length === 1 ? 'unique' : 'ambiguous' };
    });
}
