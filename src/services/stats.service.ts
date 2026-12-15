import { prisma } from '@/lib/prisma';
import { calculatePearsonCorrelation, calculateSpearmanCorrelation } from '@/stats/correlations';
import { InsightGenerator } from '@/stats/insights';
import { MIN_ABS_COEFFICIENT, MIN_PAIRED_DAYS, SIGNIFICANCE_ALPHA } from '@/stats/thresholds';
import { dashboardPairs, type PairDays } from '@/lib/pattern-readiness';
import { isMedicationOnlyPair, medicationDailyValues, medicationVariableId, medicationVariableInfo } from '@/lib/medication-variables';
import type { Translate } from '@/i18n/translate';
import type { SubvariableType } from '@prisma/client';

type SubvariableInfo = { name: string; habitName: string; type: SubvariableType };

interface Pivot {
    dataByDate: Record<string, Record<string, number>>;
    subvarInfo: Record<string, SubvariableInfo>;
    uniqueSubvars: string[];
}

/** A subvariable's stored metadata, or an empty object when it is legacy or malformed. */
function parseMetadata(raw: string | null | undefined): { aggregation?: 'sum' } {
    try {
        return JSON.parse(raw || '{}');
    } catch {
        return {};
    }
}

/** How far back the dashboard's statistics read. */
export const PIVOT_WINDOW_DAYS = 365;

function pivotWindowStart(): Date {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - PIVOT_WINDOW_DAYS + 1);
    return start;
}

/**
 * The dose read starts a day earlier than the pivot: a dose's day is the calendar day in the zone
 * it was recorded in, which can begin before the UTC window does.
 */
function doseWindowStart(): Date {
    return new Date(pivotWindowStart().getTime() - 86_400_000);
}

export class StatsService {
    /** Fingerprint the actual pivot inputs in Postgres without transferring measurements. */
    static async getInsightsSourceVersion(userId: string): Promise<string> {
        // Doses and medications are part of the inputs now, so a corrected or deleted dose has to
        // change the fingerprint. Without them a cached pattern would outlive the data behind it.
        // The account's timezone is an input too: it decides which calendar day a medication was
        // created on, and therefore which quiet days count as zero doses.
        const [row] = await prisma.$queryRaw<{ version: string }[]>`
            SELECT count(*)::text || ':v3:' || md5(coalesce(string_agg(
                jsonb_build_array(e.id, e."logicalDate", e.timestamp, v."subvariableId", v."numericValue",
                    s.name, s.type, s.metadata, h.name)::text,
                E'\n' ORDER BY e.id, v."subvariableId"
            ), '')) || ':' || coalesce((
                SELECT md5(coalesce(string_agg(
                    jsonb_build_array(d.id, d."medicationId", d.status, d."occurredAt", d."timeZone")::text,
                    E'\n' ORDER BY d.id
                ), ''))
                FROM "MedicationDose" d
                WHERE d."userId" = ${userId} AND d."occurredAt" >= ${doseWindowStart()}
            ), '') || ':' || coalesce((
                SELECT md5(coalesce(string_agg(
                    jsonb_build_array(m.id, m.substance, m."createdAt", m.archived)::text,
                    E'\n' ORDER BY m.id
                ), ''))
                FROM "Medication" m
                WHERE m."userId" = ${userId} AND m.archived = false
            ), '') || ':' || coalesce((
                SELECT md5(coalesce(u.timezone, ''))
                FROM "User" u
                WHERE u.id = ${userId}
            ), '') AS version
            FROM "HabitEntry" e
            LEFT JOIN "SubvariableEntry" v ON v."habitEntryId" = e.id
            LEFT JOIN "Subvariable" s ON s.id = v."subvariableId"
            LEFT JOIN "Habit" h ON h.id = s."habitId"
            WHERE e."userId" = ${userId} AND e."logicalDate" >= ${pivotWindowStart()}`;
        return row.version;
    }

    /**
     * Every entry a person has, pivoted to date -> variable -> value. Both the
     * correlation engine and the readiness counter read the same shape, so the
     * "6 more days together" line cannot drift from the rule that decides when a
     * pattern appears.
     */
    private static async loadPivot(userId: string, t?: Translate): Promise<Pivot> {
        // A year of entries is enough for every rule here (14 paired days, and correlations that
        // a person can act on). Reading the whole history on every dashboard open made the first
        // paint scale with account age, which is why the pivot is now bounded.
        const windowStart = pivotWindowStart();
        const [entries, medications, doses, owner] = await Promise.all([
            prisma.habitEntry.findMany({
                where: { userId, logicalDate: { gte: windowStart } },
                include: {
                    subvariableEntries: {
                        orderBy: { subvariableId: 'asc' },
                        include: {
                            subvariable: {
                                include: { habit: true }
                            }
                        }
                    }
                },
                orderBy: [{ logicalDate: 'asc' }, { timestamp: 'asc' }, { id: 'asc' }]
            }),
            prisma.medication.findMany({
                where: { userId, archived: false },
                select: { id: true, substance: true, createdAt: true }
            }),
            prisma.medicationDose.findMany({
                where: { userId, occurredAt: { gte: doseWindowStart() } },
                select: { medicationId: true, status: true, occurredAt: true, timeZone: true }
            }),
            // The creation day of a medication is the day in the person's own zone, not UTC.
            prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } })
        ]);

        const dataByDate: Pivot['dataByDate'] = {};
        const subvarInfo: Pivot['subvarInfo'] = {};
        const subvarIds = new Set<string>();

        entries.forEach(entry => {
            const dateKey = entry.logicalDate.toISOString().split('T')[0];
            if (!dataByDate[dateKey]) dataByDate[dateKey] = {};

            entry.subvariableEntries.forEach(sub => {
                // A dose tracker logs one entry per cup; the day's value is their sum, which is
                // what the chart shows and what the statistics must agree with. Last-wins made a
                // three-coffee day read as the last cup's mg.
                const metadata = parseMetadata(sub.subvariable.metadata);
                const previous = dataByDate[dateKey][sub.subvariableId];
                dataByDate[dateKey][sub.subvariableId] = metadata.aggregation === 'sum' && previous !== undefined
                    ? previous + sub.numericValue
                    : sub.numericValue;
                subvarIds.add(sub.subvariableId);

                if (!subvarInfo[sub.subvariableId]) {
                    subvarInfo[sub.subvariableId] = {
                        name: sub.subvariable.name,
                        habitName: sub.subvariable.habit.name,
                        type: sub.subvariable.type
                    };
                }
            });
        });

        // Medication doses join the pivot as one derived variable per active medication: the
        // number of doses taken that day. A day after the medication existed counts as zero only
        // when there is a check-in that day, so a day the app was not opened stays missing instead
        // of reading as "no doses".
        //
        // Lab results stay out on purpose. A person has a handful of results a year, not enough
        // paired days for MIN_PAIRED_DAYS, and a coefficient on four points would be noise wearing
        // a number's clothes.
        const doseValues = medicationDailyValues({
            medications,
            doses,
            loggedDays: Object.keys(dataByDate),
            timeZone: owner?.timezone,
            sinceDay: windowStart.toISOString().slice(0, 10)
        });

        for (const medication of medications) {
            const variableId = medicationVariableId(medication.id);
            const byDay = doseValues.get(variableId);
            if (!byDay || byDay.size === 0) continue;
            for (const [day, count] of byDay) {
                (dataByDate[day] ??= {})[variableId] = count;
            }
            subvarIds.add(variableId);
            subvarInfo[variableId] = medicationVariableInfo(medication, t);
        }

        return { dataByDate, subvarInfo, uniqueSubvars: Array.from(subvarIds) };
    }

    /** Paired-day counts for every pair, named the way a person reads them. */
    static async pairDayCounts(userId: string, t?: Translate): Promise<PairDays[]> {
        const { dataByDate, subvarInfo, uniqueSubvars } = await this.loadPivot(userId, t);
        const days = Object.values(dataByDate);
        const pairs: PairDays[] = [];

        for (let i = 0; i < uniqueSubvars.length; i++) {
            for (let j = i + 1; j < uniqueSubvars.length; j++) {
                const id1 = uniqueSubvars[i];
                const id2 = uniqueSubvars[j];
                if (isMedicationOnlyPair(id1, id2)) continue;
                let daysTogether = 0;
                for (const day of days) {
                    if (day[id1] !== undefined && day[id2] !== undefined) daysTogether += 1;
                }
                if (daysTogether === 0) continue;
                const info1 = subvarInfo[id1];
                const info2 = subvarInfo[id2];
                pairs.push({
                    first: `${info1.habitName} (${info1.name})`,
                    second: `${info2.habitName} (${info2.name})`,
                    daysTogether
                });
            }
        }

        return pairs;
    }

    /** The pairs closest to enough paired days, for the dashboard line. */
    static async getReadiness(userId: string, limit = 2, t?: Translate) {
        return dashboardPairs(await this.pairDayCounts(userId, t), limit);
    }

    /**
     * Calculates correlations between all subvariables for a user
     * This is a heavy operation, should be cached or run in background
     */
    static async calculateGlobalCorrelations(userId: string, t?: Translate) {
        const { dataByDate, subvarInfo, uniqueSubvars } = await this.loadPivot(userId, t);

        if (Object.keys(dataByDate).length < MIN_PAIRED_DAYS) return [];

        const results = [];

        // Only the pairs that reach the test belong in the Bonferroni family: two dose counts are
        // never tested (there is nothing to correlate) and a pair with fewer than
        // MIN_PAIRED_DAYS days together cannot produce a p-value. Counting them would divide
        // alpha by tests the engine never ran, which hides the patterns it did find. The skip
        // rules here are the loop's own, so the family cannot drift from what it actually runs.
        let numTests = 0;
        for (let i = 0; i < uniqueSubvars.length; i++) {
            for (let j = i + 1; j < uniqueSubvars.length; j++) {
                const id1 = uniqueSubvars[i];
                const id2 = uniqueSubvars[j];
                if (isMedicationOnlyPair(id1, id2)) continue;

                let pairedDays = 0;
                for (const dayData of Object.values(dataByDate)) {
                    if (dayData[id1] !== undefined && dayData[id2] !== undefined) pairedDays += 1;
                }
                if (pairedDays < MIN_PAIRED_DAYS) continue;
                numTests += 1;
            }
        }

        const adjustedAlpha = numTests > 0 ? SIGNIFICANCE_ALPHA / numTests : SIGNIFICANCE_ALPHA;

        for (let i = 0; i < uniqueSubvars.length; i++) {
            for (let j = i + 1; j < uniqueSubvars.length; j++) {
                const id1 = uniqueSubvars[i];
                const id2 = uniqueSubvars[j];
                if (isMedicationOnlyPair(id1, id2)) continue;

                // Extract paired arrays
                const x: number[] = [];
                const y: number[] = [];

                Object.values(dataByDate).forEach(dayData => {
                    if (dayData[id1] !== undefined && dayData[id2] !== undefined) {
                        x.push(dayData[id1]);
                        y.push(dayData[id2]);
                    }
                });

                if (x.length < MIN_PAIRED_DAYS) continue;

                // Choose method based on types
                // If both are numeric continuous -> Pearson
                // If any is ordinal/scale -> Spearman
                const type1 = subvarInfo[id1].type;
                const type2 = subvarInfo[id2].type;

                const isOrdinal = type1 === 'SCALE_0_10' || type2 === 'SCALE_0_10';

                const correlation = isOrdinal
                    ? calculateSpearmanCorrelation(x, y)
                    : calculatePearsonCorrelation(x, y);

                if (correlation && correlation.pValue < adjustedAlpha && Math.abs(correlation.coefficient) > MIN_ABS_COEFFICIENT) {
                    const info1 = subvarInfo[id1];
                    const info2 = subvarInfo[id2];

                    // A boolean outcome and a numeric value from the same tracker are
                    // often mechanically linked, not an independent discovery. For
                    // example, workout intensity is usually zero when "Did Workout?"
                    // is false. Keep these out of global insights to avoid tautologies.
                    const sameTracker = info1.habitName === info2.habitName;
                    const oneBoolean = type1 === 'BOOLEAN' || type2 === 'BOOLEAN';
                    if (sameTracker && oneBoolean) continue;

                    results.push({
                        variable1: { id: id1, name: info1.name, habit: info1.habitName },
                        variable2: { id: id2, name: info2.name, habit: info2.habitName },
                        ...correlation,
                        text: InsightGenerator.interpretCorrelation(
                            `${info1.habitName} (${info1.name})`,
                            `${info2.habitName} (${info2.name})`,
                            correlation
                        )
                    });
                }
            }
        }

        // Sort by strength
        return results.sort((a, b) => Math.abs(b.coefficient) - Math.abs(a.coefficient));
    }
}
