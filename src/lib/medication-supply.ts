import { normalizeUnit } from './medications';

/**
 * Units the app counts one at a time. A measurement such as ml, mg or g is absent on purpose:
 * without an amount there is no honest way to turn a taken dose into those units.
 */
const countableUnits = new Set([
    'tablet', 'pill', 'capsule', 'drop', 'puff', 'patch', 'lozenge', 'sachet', 'suppository', 'spray', 'unit', 'piece',
]);

export type SupplyConfig = {
    supplyQuantity: number | null;
    supplyUnit: string | null;
    dose: number | null;
    doseUnit: string | null;
};

export type DoseValues = { status: string; amount: number | null; unit: string | null };

/**
 * Supply units one recorded dose takes from the count, or null when the record cannot be
 * converted without guessing.
 *
 * The recorded amount wins when its unit is the supply unit. A taken dose with no amount falls
 * back to the medication's own dose, then to a single countable supply unit. A recorded amount in
 * another unit stays unconverted, because nothing in the data model relates mg to tablets.
 */
export function doseSupplyUnits(dose: DoseValues, medication: SupplyConfig): number | null {
    if (dose.status !== 'taken' || medication.supplyQuantity === null || !medication.supplyUnit) return null;
    const supplyUnit = normalizeUnit(medication.supplyUnit);
    if (dose.amount !== null && dose.unit !== null) {
        return normalizeUnit(dose.unit) === supplyUnit ? dose.amount : null;
    }
    if (medication.dose !== null && medication.doseUnit && normalizeUnit(medication.doseUnit) === supplyUnit) return medication.dose;
    return countableUnits.has(supplyUnit) ? 1 : null;
}

type SupplyScope = { id: string; userId: string };

type SupplyClient = {
    $queryRaw: <T>(query: TemplateStringsArray, ...values: unknown[]) => Promise<T>;
    medication: {
        updateMany: (args: {
            where: SupplyScope & { supplyQuantity?: { not: null } };
            data: { supplyQuantity: { decrement: number } | { increment: number } };
        }) => Promise<{ count: number }>;
    };
};

/**
 * Takes up to `units` from the count inside the caller's transaction and returns what was really
 * taken. The medication row is locked first, so a refill in another request waits for this one and
 * the clamp at zero is exact. The caller stores the returned value on the dose, so a later
 * correction gives back exactly this amount, whatever the medication settings are by then.
 */
export async function consumeSupply(tx: SupplyClient, scope: SupplyScope, units: number): Promise<number> {
    if (!(units > 0)) return 0;
    const rows = await tx.$queryRaw<Array<{ supplyQuantity: number | null }>>`SELECT "supplyQuantity" FROM "Medication" WHERE id = ${scope.id} AND "userId" = ${scope.userId} FOR UPDATE`;
    const available = rows[0]?.supplyQuantity;
    if (available === null || available === undefined || available <= 0) return 0;
    const taken = Math.min(units, available);
    await tx.medication.updateMany({ where: { ...scope }, data: { supplyQuantity: { decrement: taken } } });
    return taken;
}

/** Gives back what a dose actually took. A count that was removed since stays removed. */
export async function restoreSupply(tx: SupplyClient, scope: SupplyScope, units: number): Promise<void> {
    if (!(units > 0)) return;
    await tx.medication.updateMany({ where: { ...scope, supplyQuantity: { not: null } }, data: { supplyQuantity: { increment: units } } });
}
