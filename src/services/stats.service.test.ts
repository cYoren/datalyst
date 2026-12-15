// @vitest-environment node
/**
 * Doses reach the pattern engine.
 *
 * The promise is "on the days I took X, my symptom Y was": a dose logged on the Medications screen
 * has to arrive in the same pivot as the check-ins, with a variable a person can read, and it has
 * to respect the same minimums as every other pair.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
    habitEntry: { findMany: vi.fn() },
    medication: { findMany: vi.fn() },
    medicationDose: { findMany: vi.fn() },
    user: { findUnique: vi.fn() },
}));

vi.mock('@/lib/prisma', () => ({ prisma: mock }));

import { StatsService } from './stats.service';
import { calculatePearsonCorrelation } from '@/stats/correlations';
import { SIGNIFICANCE_ALPHA } from '@/stats/thresholds';

const today = new Date();
today.setUTCHours(0, 0, 0, 0);
const dayAt = (offset: number) => new Date(today.getTime() + offset * 86_400_000);

/** Twenty consecutive check-ins ending today. */
const DAYS = Array.from({ length: 20 }, (_, index) => dayAt(index - 19));

/** Doses taken per day, repeating 0, 1, 2 so the day's value is a count and not a flag. */
const dosesTaken = (index: number) => index % 3;

/** The symptom that follows the dose, with a wobble so the relationship is not a straight line. */
const symptom = (index: number) => 3 + 1.5 * dosesTaken(index) + (index % 2 === 0 ? 0.4 : -0.4);

function entryWithSymptom(day: Date, value: number) {
    return {
        id: `entry-${day.toISOString()}`,
        logicalDate: day,
        timestamp: day,
        subvariableEntries: [{
            subvariableId: 'symptom-1',
            numericValue: value,
            subvariable: {
                name: 'Headache',
                type: 'NUMERIC',
                metadata: null,
                habit: { name: 'Symptoms' },
            },
        }],
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    mock.habitEntry.findMany.mockResolvedValue(DAYS.map((day, index) => entryWithSymptom(day, symptom(index))));
    mock.medication.findMany.mockResolvedValue([
        { id: 'med-1', substance: 'Sertraline', createdAt: dayAt(-40) },
    ]);
    mock.medicationDose.findMany.mockResolvedValue(
        DAYS.flatMap((day, index) => Array.from({ length: dosesTaken(index) }, (_, doseIndex) => ({
            medicationId: 'med-1',
            status: 'taken',
            occurredAt: new Date(day.getTime() + (8 + doseIndex) * 3_600_000),
            timeZone: 'UTC',
        })))
    );
    mock.user.findUnique.mockResolvedValue({ timezone: 'UTC' });
});

describe('StatsService with medication doses', () => {
    it('reports a correlation between a medication and a symptom subvariable', async () => {
        const results = await StatsService.calculateGlobalCorrelations('owner');

        expect(results).toHaveLength(1);
        const [correlation] = results;
        expect(correlation.variable1).toMatchObject({ id: 'symptom-1', name: 'Headache', habit: 'Symptoms' });
        expect(correlation.variable2).toMatchObject({ id: 'med:med-1', name: 'Sertraline: doses taken', habit: 'Medications' });
        expect(correlation.n).toBe(20);
        expect(correlation.method).toBe('pearson');
        expect(correlation.coefficient).toBeGreaterThan(0.8);
        expect(correlation.pValue).toBeLessThan(0.01);
        // The sentence a person reads names the substance and what was counted.
        expect(correlation.text).toContain('Medications (Sertraline: doses taken)');
    });

    it('counts paired days for a medication so the readiness line can name it', async () => {
        const pairs = await StatsService.pairDayCounts('owner');

        expect(pairs).toEqual([{
            first: 'Symptoms (Headache)',
            second: 'Medications (Sertraline: doses taken)',
            daysTogether: 20,
        }]);
    });

    it('finds no pattern when the doses do not move with the symptom', async () => {
        // The symptom alternates every day while the doses cycle every three, so the pair is noise.
        mock.habitEntry.findMany.mockResolvedValue(
            DAYS.map((day, index) => entryWithSymptom(day, index % 2 === 0 ? 7 : 3))
        );

        expect(await StatsService.calculateGlobalCorrelations('owner')).toEqual([]);
    });

    it('puts only the pairs that reach the test in the Bonferroni family', async () => {
        // Four medications on one schedule: the pairs that a person can act on are the four
        // symptom x medication ones, and the six dose x dose pairs are never tested at all.
        const medications = ['med-1', 'med-2', 'med-3', 'med-4'].map(id => ({
            id,
            substance: id,
            createdAt: dayAt(-40),
        }));
        mock.medication.findMany.mockResolvedValue(medications);
        mock.medicationDose.findMany.mockResolvedValue(
            medications.flatMap(medication => DAYS.flatMap((day, index) => Array.from(
                { length: dosesTaken(index) },
                (_, doseIndex) => ({
                    medicationId: medication.id,
                    status: 'taken',
                    occurredAt: new Date(day.getTime() + (8 + doseIndex) * 3_600_000),
                    timeZone: 'UTC',
                })
            )))
        );

        // The symptom follows the dose count weakly enough to sit between the two alphas.
        const symptoms = DAYS.map((_, index) => 3 + 2 * dosesTaken(index) + (index % 2 === 0 ? 2 : -2));
        mock.habitEntry.findMany.mockResolvedValue(
            DAYS.map((day, index) => entryWithSymptom(day, symptoms[index]))
        );

        const pValue = calculatePearsonCorrelation(DAYS.map((_, index) => dosesTaken(index)), symptoms)!.pValue;
        // Significant against 0.05 / 4, the four tested pairs.
        expect(pValue).toBeLessThan(SIGNIFICANCE_ALPHA / 4);
        // ...and hidden if every pair were counted, which is 0.05 / 10 here.
        expect(pValue).toBeGreaterThan(SIGNIFICANCE_ALPHA / 10);

        const results = await StatsService.calculateGlobalCorrelations('owner');

        expect(results).toHaveLength(4);
        for (const correlation of results) {
            // One side is always the tracker: a dose pair is never reported.
            expect([correlation.variable1.id, correlation.variable2.id]).toContain('symptom-1');
        }
    });

    it('leaves a skipped dose as a zero day, not as a taken one', async () => {
        mock.medicationDose.findMany.mockResolvedValue(
            DAYS.map(day => ({
                medicationId: 'med-1',
                status: 'skipped',
                occurredAt: new Date(day.getTime() + 9 * 3_600_000),
                timeZone: 'UTC',
            }))
        );

        // Every day is zero, so the dose variable has no variance and the engine says nothing.
        expect(await StatsService.calculateGlobalCorrelations('owner')).toEqual([]);
    });
});
