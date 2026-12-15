import { describe, expect, it } from 'vitest';
import { medicationInput, remainingDoseEstimate } from './medications';

describe('medication supply', () => {
    it('estimates only when dose and supply units are compatible', () => {
        expect(remainingDoseEstimate({ dose: 2, doseUnit: 'tablets', supplyQuantity: 11, supplyUnit: 'tablet' })).toBe(5);
        expect(remainingDoseEstimate({ dose: 2, doseUnit: 'mg', supplyQuantity: 11, supplyUnit: 'tablets' })).toBeNull();
        expect(remainingDoseEstimate({ dose: 2, doseUnit: 'tablet', supplyQuantity: null, supplyUnit: 'tablet' })).toBeNull();
    });

    it('requires supply quantity and unit together', () => {
        const base = { substance: 'Example', formulation: null, strength: null, dose: null, doseUnit: null, route: null, schedule: null };
        expect(medicationInput.safeParse({ ...base, supplyQuantity: 10, supplyUnit: null }).success).toBe(false);
        expect(medicationInput.safeParse({ ...base, supplyQuantity: null, supplyUnit: 'tablet' }).success).toBe(false);
        expect(medicationInput.safeParse({ ...base, supplyQuantity: 10, supplyUnit: 'tablet' }).success).toBe(true);
    });
});
