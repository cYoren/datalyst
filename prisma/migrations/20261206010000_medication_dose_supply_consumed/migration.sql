-- Units each dose actually took from the medication's supply count, so a correction gives back
-- exactly that amount. Null means unknown: a dose recorded before supply tracking, or imported
-- from an older export. A correction of such a dose leaves the count alone.
ALTER TABLE "MedicationDose" ADD COLUMN IF NOT EXISTS "supplyConsumed" DOUBLE PRECISION;
