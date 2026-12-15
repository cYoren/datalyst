-- 20261118090000 added these foreign-key indexes on purpose (Habit deletes cascade into Experiment,
-- and experiment lookups by variable). They were never declared in schema.prisma, so
-- 20261201030000_schema_baseline_reconcile dropped them to make `prisma migrate diff` empty.
-- Restore them and declare them in the schema so the diff stays empty with the indexes present.
CREATE INDEX IF NOT EXISTS "Experiment_independentId_idx" ON "Experiment"("independentId");
CREATE INDEX IF NOT EXISTS "Experiment_dependentId_idx" ON "Experiment"("dependentId");
