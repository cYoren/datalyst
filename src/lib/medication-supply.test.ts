// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { consumeSupply, doseSupplyUnits, restoreSupply } from './medication-supply';

const medication = { supplyQuantity: 10, supplyUnit: 'tablet', dose: 1, doseUnit: 'tablet' };
const taken = { status: 'taken', amount: 2, unit: 'tablet' };
const skipped = { status: 'skipped', amount: null, unit: null };

describe('supply units for a recorded dose', () => {
    it('uses the recorded amount when its unit is the supply unit', () => {
        expect(doseSupplyUnits(taken, medication)).toBe(2);
        expect(doseSupplyUnits({ status: 'taken', amount: 2, unit: 'tablets' }, medication)).toBe(2);
        expect(doseSupplyUnits({ status: 'taken', amount: 5, unit: 'ml' }, { ...medication, supplyUnit: 'ml', supplyQuantity: 100 })).toBe(5);
    });
    it('does not move supply for a dose that was not taken', () => {
        expect(doseSupplyUnits(skipped, medication)).toBeNull();
        expect(doseSupplyUnits({ status: 'missed', amount: null, unit: null }, medication)).toBeNull();
    });
    it('does not convert an amount recorded in another unit', () => {
        expect(doseSupplyUnits({ status: 'taken', amount: 500, unit: 'mg' }, medication)).toBeNull();
        expect(doseSupplyUnits({ status: 'taken', amount: 3, unit: 'capsule' }, medication)).toBeNull();
    });
    it('does not guess for a measurement supply unit without a recorded amount', () => {
        expect(doseSupplyUnits({ status: 'taken', amount: null, unit: null }, { ...medication, supplyUnit: 'ml', supplyQuantity: 100 })).toBeNull();
        expect(doseSupplyUnits({ status: 'taken', amount: null, unit: null }, { ...medication, supplyUnit: 'mg', doseUnit: null, supplyQuantity: 100 })).toBeNull();
    });
    it('falls back to the medication dose, then to one countable unit', () => {
        expect(doseSupplyUnits({ status: 'taken', amount: null, unit: null }, { ...medication, dose: 2 })).toBe(2);
        expect(doseSupplyUnits({ status: 'taken', amount: null, unit: null }, { ...medication, dose: null, doseUnit: null })).toBe(1);
        expect(doseSupplyUnits({ status: 'taken', amount: null, unit: null }, { ...medication, dose: null, doseUnit: null, supplyUnit: 'capsules' })).toBe(1);
    });
    it('leaves a medication without a configured supply alone', () => {
        expect(doseSupplyUnits(taken, { ...medication, supplyQuantity: null })).toBeNull();
        expect(doseSupplyUnits(taken, { ...medication, supplyUnit: null })).toBeNull();
    });
});

// A tiny in-memory medication row that behaves like the two statements the helpers send.
function row(initial: number | null) {
    const state = { supplyQuantity: initial };
    const tx = {
        $queryRaw: async <T,>() => [{ supplyQuantity: state.supplyQuantity }] as T,
        medication: {
            updateMany: async ({ where, data }: { where: { supplyQuantity?: { not: null } }; data: { supplyQuantity: { decrement: number } | { increment: number } } }) => {
                if (state.supplyQuantity === null) return { count: 0 };
                if ('decrement' in data.supplyQuantity) state.supplyQuantity -= data.supplyQuantity.decrement;
                else state.supplyQuantity += data.supplyQuantity.increment;
                void where;
                return { count: 1 };
            },
        },
    };
    return { state, tx };
}
const scope = { id: 'm1', userId: 'owner' };

describe('consuming and restoring supply', () => {
    it('takes the full amount when there is enough and returns it', async () => {
        const { state, tx } = row(10);
        expect(await consumeSupply(tx, scope, 2)).toBe(2);
        expect(state.supplyQuantity).toBe(8);
    });
    it('stops at zero and returns only what was really taken', async () => {
        const { state, tx } = row(1);
        expect(await consumeSupply(tx, scope, 2)).toBe(1);
        expect(state.supplyQuantity).toBe(0);
    });
    it('takes nothing without a configured count or units', async () => {
        const unset = row(null);
        expect(await consumeSupply(unset.tx, scope, 2)).toBe(0);
        const empty = row(5);
        expect(await consumeSupply(empty.tx, scope, 0)).toBe(0);
        expect(empty.state.supplyQuantity).toBe(5);
    });
    it('a clamped dose corrected to skipped gives back only what it took', async () => {
        const { state, tx } = row(1);
        const taken = await consumeSupply(tx, scope, 2);
        await restoreSupply(tx, scope, taken);
        expect(state.supplyQuantity).toBe(1);
    });
    it('repeated taken and skipped corrections never inflate the count', async () => {
        const { state, tx } = row(1);
        let held = 0;
        for (let i = 0; i < 5; i++) {
            await restoreSupply(tx, scope, held);
            held = await consumeSupply(tx, scope, 2);
            await restoreSupply(tx, scope, held);
            held = 0;
        }
        expect(state.supplyQuantity).toBe(1);
    });
    it('restoring after the medication dose setting changed uses the stored amount, not the new setting', async () => {
        const { state, tx } = row(10);
        const stored = await consumeSupply(tx, scope, doseSupplyUnits({ status: 'taken', amount: null, unit: null }, { ...medication, dose: 1 }) ?? 0);
        // The medication is later edited to 2 tablets per dose; the correction restores the stored 1.
        await restoreSupply(tx, scope, stored);
        expect(state.supplyQuantity).toBe(10);
    });
});
