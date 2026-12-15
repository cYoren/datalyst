CREATE UNIQUE INDEX IF NOT EXISTS "Medication_id_userId_key" ON "Medication"("id", "userId");
CREATE TABLE IF NOT EXISTS "MedicationDose" (
  "id" TEXT PRIMARY KEY, "medicationId" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1, "status" TEXT NOT NULL, "occurredAt" TIMESTAMP(3) NOT NULL,
  "timeZone" TEXT NOT NULL, "amount" DOUBLE PRECISION, "unit" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
ALTER TABLE "MedicationDose" ADD COLUMN IF NOT EXISTS "requestId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "MedicationDose_userId_requestId_key" ON "MedicationDose"("userId", "requestId");
CREATE TABLE IF NOT EXISTS "MedicationDoseRevision" (
  "id" TEXT PRIMARY KEY, "doseId" TEXT NOT NULL, "revision" INTEGER NOT NULL,
  "status" TEXT NOT NULL, "occurredAt" TIMESTAMP(3) NOT NULL, "timeZone" TEXT NOT NULL,
  "amount" DOUBLE PRECISION, "unit" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "MedicationDose_userId_occurredAt_idx" ON "MedicationDose"("userId", "occurredAt");
CREATE INDEX IF NOT EXISTS "MedicationDose_medicationId_userId_idx" ON "MedicationDose"("medicationId", "userId");
CREATE UNIQUE INDEX IF NOT EXISTS "MedicationDoseRevision_doseId_revision_key" ON "MedicationDoseRevision"("doseId", "revision");
DO $$ BEGIN ALTER TABLE "MedicationDose" ADD CONSTRAINT "MedicationDose_medicationId_userId_fkey"
  FOREIGN KEY ("medicationId", "userId") REFERENCES "Medication"("id", "userId") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "MedicationDoseRevision" ADD CONSTRAINT "MedicationDoseRevision_doseId_fkey"
  FOREIGN KEY ("doseId") REFERENCES "MedicationDose"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE "MedicationDose" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MedicationDoseRevision" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "MedicationDose", "MedicationDoseRevision" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE "MedicationDose", "MedicationDoseRevision" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE "MedicationDose", "MedicationDoseRevision" FROM authenticated; END IF;
END $$;
