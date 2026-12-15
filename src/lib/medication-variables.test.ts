// @vitest-environment node
/**
 * Doses from the Medications screen as a daily variable.
 *
 * The rule that matters in every case here: a taken dose counts on the day the person took it, a
 * skipped or missed row is a known zero, and any other day is missing unless the person checked in
 * inside a run of recorded dose rows.
 */
import { describe, expect, it } from 'vitest';
import { makeTranslate } from '@/i18n/translate';
import {
    isMedicationOnlyPair,
    medicationDailyValues,
    medicationVariableId,
    medicationVariableInfo,
    isMedicationVariableId,
} from './medication-variables';

const medication = { id: 'med-1', substance: 'Sertraline', createdAt: new Date('2026-11-01T12:00:00Z') };
const variableId = medicationVariableId(medication.id);

const dose = (day: string, time = '10:00:00', status = 'taken', timeZone = 'UTC') => ({
    medicationId: medication.id,
    status,
    occurredAt: new Date(`${day}T${time}Z`),
    timeZone,
});

const days = (...values: string[]) => values;

function counts(result: Map<string, Map<string, number>>, id = variableId) {
    return Object.fromEntries(result.get(id) ?? []);
}

describe('medicationDailyValues', () => {
    it('counts taken doses and ignores skipped and missed ones', () => {
        const result = medicationDailyValues({
            medications: [medication],
            doses: [
                dose('2026-11-05'),
                dose('2026-11-05', '20:00:00'),
                dose('2026-11-06', '10:00:00', 'skipped'),
                dose('2026-11-07', '10:00:00', 'missed'),
            ],
            loggedDays: days('2026-11-05', '2026-11-06', '2026-11-07'),
        });

        // Two tablets on the 5th, and a zero on the two days the person logged without one.
        expect(counts(result)).toEqual({ '2026-11-05': 2, '2026-11-06': 0, '2026-11-07': 0 });
    });

    it('leaves a day with no check-in missing instead of turning it into a zero', () => {
        const result = medicationDailyValues({
            medications: [medication],
            doses: [dose('2026-11-05')],
            loggedDays: days('2026-11-05', '2026-11-09'),
        });

        // The 6th, 7th and 8th were never opened, so they are unknown, not "no doses".
        expect(counts(result)).toEqual({ '2026-11-05': 1 });
        expect(counts(result)['2026-11-06']).toBeUndefined();
    });

    it('does not read a check-in alone as proof that the day had no doses', () => {
        const result = medicationDailyValues({
            medications: [medication],
            // The last dose row is five days earlier: the 9th is a check-in with no dose log near
            // it, so the app was opened but the doses may simply not have been written down.
            doses: [dose('2026-11-04')],
            loggedDays: days('2026-11-04', '2026-11-09'),
        });

        expect(counts(result)).toEqual({ '2026-11-04': 1 });
        expect(counts(result)['2026-11-09']).toBeUndefined();
    });

    it('counts a check-in as a zero inside a run of recorded doses', () => {
        const result = medicationDailyValues({
            medications: [medication],
            doses: [dose('2026-11-05')],
            loggedDays: days('2026-11-02', '2026-11-05', '2026-11-08', '2026-11-09'),
        });

        // Three days either side of the recorded dose is still the same logged run; the 9th, four
        // days out, is already a gap where the dose log could have been forgotten.
        expect(counts(result)).toEqual({
            '2026-11-02': 0,
            '2026-11-05': 1,
            '2026-11-08': 0,
        });
        expect(counts(result)['2026-11-09']).toBeUndefined();
    });

    it('counts an explicit skip as the known zero of its own day', () => {
        const result = medicationDailyValues({
            medications: [medication],
            // A skip is the person saying the dose did not happen, so it needs no check-in.
            doses: [dose('2026-11-06', '10:00:00', 'skipped')],
            loggedDays: days(),
        });

        expect(counts(result)).toEqual({ '2026-11-06': 0 });
    });

    it('places a dose on the day in the zone it was recorded in, near midnight', () => {
        const result = medicationDailyValues({
            medications: [medication],
            // 23:30 on the 5th in São Paulo is already the 6th in UTC.
            doses: [dose('2026-11-06', '02:30:00', 'taken', 'America/Sao_Paulo')],
            loggedDays: days('2026-11-05', '2026-11-06'),
        });

        expect(counts(result)).toEqual({ '2026-11-05': 1, '2026-11-06': 0 });
    });

    it('drops a deleted medication instead of inventing a variable for its doses', () => {
        const result = medicationDailyValues({
            medications: [medication],
            doses: [
                dose('2026-11-05'),
                { ...dose('2026-11-05'), medicationId: 'deleted-medication' },
            ],
            loggedDays: days('2026-11-05'),
        });

        expect([...result.keys()]).toEqual([variableId]);
        expect(counts(result)).toEqual({ '2026-11-05': 1 });
    });

    it('drops a dose recorded before the window and bounds zeros to it', () => {
        const result = medicationDailyValues({
            medications: [medication],
            doses: [dose('2026-10-29'), dose('2026-11-02')],
            loggedDays: days('2026-11-01', '2026-11-03'),
            sinceDay: '2026-11-01',
        });

        // The October dose is outside the read; its row still makes the 1st a known zero, and the
        // 2nd keeps its own count.
        expect(counts(result)).toEqual({ '2026-11-01': 0, '2026-11-02': 1, '2026-11-03': 0 });
    });

    it('counts no zero day before the medication was created', () => {
        const result = medicationDailyValues({
            medications: [medication],
            // A skip before the medication existed cannot be a day at zero doses.
            doses: [dose('2026-10-25', '10:00:00', 'skipped')],
            loggedDays: days('2026-10-25'),
            timeZone: 'America/Sao_Paulo',
        });

        // Created on 2026-11-01 at 09:00 in São Paulo: the October skip predates it.
        expect(counts(result)).toEqual({});
    });
});

describe('medication variable identity', () => {
    it('uses a prefix a subvariable id cannot carry, and names the substance', () => {
        expect(variableId).toBe('med:med-1');
        expect(isMedicationVariableId(variableId)).toBe(true);
        expect(isMedicationVariableId('clx0f2m9p0001')).toBe(false);
        expect(medicationVariableInfo(medication)).toEqual({
            name: 'Sertraline: doses taken',
            habitName: 'Medications',
            type: 'NUMERIC',
        });
    });

    it('does not produce a dangling label for a blank substance', () => {
        expect(medicationVariableInfo({ id: 'm', substance: '  ' }).name).toBe('Doses taken');
    });
});

describe('medication variable labels and pairs', () => {
    it('names the variable in the reader’s language', () => {
        expect(medicationVariableInfo({ id: 'm1', substance: 'Ibuprofeno' }, makeTranslate('pt-BR'))).toMatchObject({
            name: 'Ibuprofeno: doses tomadas',
            habitName: 'Medicamentos',
        });
        expect(medicationVariableInfo({ id: 'm1', substance: 'Ibuprofen' }).name).toBe('Ibuprofen: doses taken');
    });

    it('treats two dose counts as no pair, and a dose with a tracker as one', () => {
        expect(isMedicationOnlyPair('med:a', 'med:b')).toBe(true);
        expect(isMedicationOnlyPair('med:a', 'ckx123')).toBe(false);
    });
});
