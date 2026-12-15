/**
 * Doses logged on the Medications screen as a daily variable the pattern engine can read.
 *
 * A dose is not a check-in and has no `HabitEntry`, so before this module a person on medication
 * could not learn that their symptom follows their doses (`PRODUCT.md`, hyperpersonalized
 * medicine). The derivation is one number per day per medication: how many doses the person
 * recorded as taken.
 *
 * Three rules make the number mean what it looks like:
 *
 * - the day is the day the person experienced it, read with `localDayIn` from the zone stored on
 *   the dose — the same helper the app uses for a check-in's logical day, so a dose logged at
 *   23:30 in São Paulo counts on that day and not the next one;
 * - only `taken` counts, because a skipped or missed dose is a day at zero, not a day at one;
 * - the current dose row is read, never a revision, so a correction replaces the earlier value
 *   instead of adding to it.
 *
 * A day without a taken dose is a zero only when the dose log is known to cover it: either a
 * `skipped` or `missed` row for that medication says the dose did not happen, or the person checked
 * in that day and recorded at least one dose row of that medication (any status) within three days
 * either side, which is what shows they were still logging it around then. Every other day is
 * missing. A check-in on its own proves the app was opened, not that the day's doses were written
 * down, and reading a forgotten log as "no doses" pulls every correlation toward the people who log
 * most. The nearby row is the evidence that a quiet day inside a logged run is a real zero.
 */

import type { SubvariableType } from '@prisma/client';
import { localDayIn } from '@/lib/logical-day';
import type { Translate } from '@/i18n/translate';
import { makeTranslate } from '@/i18n/translate';

/**
 * Prefix on the synthetic variable id. A cuid never contains a colon, so a dose variable can never
 * collide with a `Subvariable.id`, and every consumer can tell the two apart by this alone.
 */
export const MEDICATION_VARIABLE_PREFIX = 'med:';


export interface MedicationSource {
    id: string;
    substance: string;
    /** When the person added the medication; no zero day is counted before it. */
    createdAt: Date;
}

export interface DoseSource {
    medicationId: string;
    status: string;
    occurredAt: Date;
    timeZone: string;
}

export function medicationVariableId(medicationId: string): string {
    return `${MEDICATION_VARIABLE_PREFIX}${medicationId}`;
}

export function isMedicationVariableId(id: string): boolean {
    return id.startsWith(MEDICATION_VARIABLE_PREFIX);
}

/**
 * The label and type the pivot and the correlation matrix show for one medication.
 *
 * `NUMERIC` and not `SCALE_0_10` keeps the engine on Pearson: a dose count is a quantity, and a
 * rating scale is not.
 */
export function medicationVariableInfo(
    medication: Pick<MedicationSource, 'id' | 'substance'>,
    t: Translate = makeTranslate('en'),
): {
    name: string;
    habitName: string;
    type: SubvariableType;
} {
    const substance = medication.substance.trim();
    return {
        name: substance
            ? t('medications.patterns.dosesTaken', { substance })
            : t('medications.patterns.dosesTakenUnnamed'),
        habitName: t('medications.patterns.group'),
        type: 'NUMERIC',
    };
}

/**
 * Two dose counts are not an independent discovery: medications taken on the same schedule move
 * together by construction. Pairs need at least one tracker side to mean anything.
 */
export function isMedicationOnlyPair(id1: string, id2: string): boolean {
    return isMedicationVariableId(id1) && isMedicationVariableId(id2);
}

/**
 * How far either side of a check-in a recorded dose row still counts as evidence that the person
 * was logging that medication. Three days is about a dose interval, so it reaches the neighbours of
 * a regular schedule while a forgotten week stays missing.
 */
const LOGGED_RUN_DAYS = 3;

/** A `YYYY-MM-DD` day moved by whole days, without a timezone shift. */
function shiftDay(day: string, offset: number): string {
    const [year, month, date] = day.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, date + offset)).toISOString().slice(0, 10);
}

/** True when a dose row of this medication exists in the logged run around `day`. */
function inLoggedRun(doseDays: Set<string>, day: string): boolean {
    for (let offset = -LOGGED_RUN_DAYS; offset <= LOGGED_RUN_DAYS; offset += 1) {
        if (doseDays.has(shiftDay(day, offset))) return true;
    }
    return false;
}

/**
 * Taken doses per medication per day, keyed by the synthetic variable id.
 *
 * `medications` is the set of active medications; a dose whose medication is missing from that
 * list (archived, or deleted with its rows already gone) is ignored rather than becoming a
 * variable of its own. `loggedDays` is the set of days the person checked in, which together with
 * the dose rows decides whether a quiet day is a known zero or a missing one. `sinceDay` bounds the
 * read to the window the caller uses, and `timeZone` is the account's zone, used only to place the
 * medication's creation.
 */
export function medicationDailyValues(input: {
    medications: MedicationSource[];
    doses: DoseSource[];
    loggedDays: Iterable<string>;
    timeZone?: string | null;
    sinceDay?: string;
}): Map<string, Map<string, number>> {
    const { medications, doses, loggedDays, timeZone, sinceDay } = input;
    const logged = [...loggedDays];
    const counts = new Map<string, Map<string, number>>();
    const starts = new Map<string, string>();
    /** Every day this medication has a dose row on, whatever its status. */
    const doseDays = new Map<string, Set<string>>();
    /** Days with an explicit skip: the person said the dose did not happen. */
    const declinedDays = new Map<string, Set<string>>();

    for (const medication of medications) {
        counts.set(medicationVariableId(medication.id), new Map());
        starts.set(medication.id, localDayIn(timeZone, medication.createdAt));
        doseDays.set(medication.id, new Set());
        declinedDays.set(medication.id, new Set());
    }

    for (const dose of doses) {
        const recorded = doseDays.get(dose.medicationId);
        const days = counts.get(medicationVariableId(dose.medicationId));
        if (!recorded || !days) continue;
        const day = localDayIn(dose.timeZone, dose.occurredAt);
        recorded.add(day);
        if (dose.status === 'skipped' || dose.status === 'missed') {
            declinedDays.get(dose.medicationId)!.add(day);
        }
        if (dose.status !== 'taken') continue;
        if (sinceDay && day < sinceDay) continue;
        days.set(day, (days.get(day) ?? 0) + 1);
    }

    for (const [medicationId, start] of starts) {
        const days = counts.get(medicationVariableId(medicationId))!;
        const recorded = doseDays.get(medicationId)!;
        const declined = declinedDays.get(medicationId)!;
        // A skip is a zero of its own; a quiet day needs a check-in inside a run of dose rows.
        const candidates = new Set<string>([...declined, ...logged]);
        for (const day of candidates) {
            if (day < start) continue;
            if (sinceDay && day < sinceDay) continue;
            if (days.has(day)) continue;
            // Without a skip or a dose row nearby the day is unknown, not a zero.
            if (!declined.has(day) && !inLoggedRun(recorded, day)) continue;
            days.set(day, 0);
        }
    }

    return counts;
}
