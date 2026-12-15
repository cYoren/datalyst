import { z } from 'zod';
import { medicationScheduleHistory } from './medication-schedule';

const optionalText = z.string().trim().max(200).nullable();

/** Values are user-entered descriptions, not verified drug identifiers or model parameters. */
const medicationFields = z.object({
    substance: z.string().trim().min(1).max(200),
    formulation: optionalText,
    strength: optionalText,
    dose: z.number().finite().positive().max(1_000_000_000).nullable(),
    doseUnit: optionalText,
    route: optionalText,
    schedule: optionalText,
    supplyQuantity: z.number().finite().nonnegative().max(1_000_000_000).nullable().optional(),
    supplyUnit: optionalText.optional(),
    lowSupplyThreshold: z.number().finite().nonnegative().max(1_000_000_000).nullable().optional(),
});
const dosePair = (value: { dose: number | null; doseUnit: string | null }) => (value.dose === null) === !value.doseUnit;
const supplyPair = (value: { supplyQuantity?: number | null; supplyUnit?: string | null }) => (value.supplyQuantity == null) === !value.supplyUnit;
export const medicationInput = medicationFields.strict().refine(dosePair, {
    message: 'Dose and unit must be provided together',
    path: ['doseUnit'],
}).refine(supplyPair, {
    message: 'Supply quantity and unit must be provided together',
    path: ['supplyUnit'],
});

export const medicationImport = medicationFields.extend({ archived: z.boolean(), scheduleHistory: medicationScheduleHistory.optional() }).refine(dosePair, {
    message: 'Dose and unit must be provided together', path: ['doseUnit'],
}).refine(supplyPair, {
    message: 'Supply quantity and unit must be provided together', path: ['supplyUnit'],
});

export const medicationUpdate = z.discriminatedUnion('action', [
    z.object({ action: z.literal('edit'), id: z.string().min(1).max(100), record: medicationInput }).strict(),
    z.object({ action: z.literal('archive'), id: z.string().min(1).max(100) }).strict(),
    z.object({ action: z.literal('restore'), id: z.string().min(1).max(100) }).strict(),
    z.object({ action: z.literal('delete'), id: z.string().min(1).max(100) }).strict(),
    z.object({ action: z.literal('refill'), id: z.string().min(1).max(100), quantity: z.number().finite().positive().max(1_000_000_000) }).strict(),
]);

const equivalentUnits: Record<string, string> = {
    tablet: 'tablet', tablets: 'tablet', capsule: 'capsule', capsules: 'capsule',
    drop: 'drop', drops: 'drop', puff: 'puff', puffs: 'puff',
    ml: 'ml', milliliter: 'ml', milliliters: 'ml', millilitre: 'ml', millilitres: 'ml',
};

export const normalizeUnit = (value: string) => equivalentUnits[value.trim().toLowerCase()] ?? value.trim().toLowerCase();

export function remainingDoseEstimate(record: { dose: number | null; doseUnit: string | null; supplyQuantity: number | null; supplyUnit: string | null }): number | null {
    if (record.dose == null || record.dose <= 0 || !record.doseUnit || record.supplyQuantity == null || record.supplyQuantity < 0 || !record.supplyUnit) return null;
    if (normalizeUnit(record.doseUnit) !== normalizeUnit(record.supplyUnit)) return null;
    return Math.floor(record.supplyQuantity / record.dose);
}
