-- User-entered medication records are server-only health data.
CREATE TABLE IF NOT EXISTS "Medication" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "substance" TEXT NOT NULL,
  "formulation" TEXT,
  "strength" TEXT,
  "dose" DOUBLE PRECISION,
  "doseUnit" TEXT,
  "route" TEXT,
  "schedule" TEXT,
  "archived" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "Medication_userId_archived_idx" ON "Medication"("userId", "archived");
DO $$ BEGIN
  ALTER TABLE "Medication" ADD CONSTRAINT "Medication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE "Medication" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "Medication" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE "Medication" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE "Medication" FROM authenticated; END IF;
END $$;
