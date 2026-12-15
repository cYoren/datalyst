-- Read-only clinician links to part of one person's timeline.
--
-- The URL token is never stored: `tokenHash` holds its SHA-256, so a database dump cannot be
-- turned back into working links. `periodStart`/`periodEnd` and the include flags are fixed at
-- creation time and bound every query the public page runs.
CREATE TABLE IF NOT EXISTS "TimelineShare" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "includeMedications" BOOLEAN NOT NULL DEFAULT true,
  "includeLabs" BOOLEAN NOT NULL DEFAULT true,
  "includeSymptoms" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "lastViewedAt" TIMESTAMP(3),
  "viewCount" INTEGER NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS "TimelineShare_tokenHash_key" ON "TimelineShare"("tokenHash");
CREATE INDEX IF NOT EXISTS "TimelineShare_userId_createdAt_idx" ON "TimelineShare"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "TimelineShare_expiresAt_idx" ON "TimelineShare"("expiresAt");

DO $$ BEGIN
  ALTER TABLE "TimelineShare" ADD CONSTRAINT "TimelineShare_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- A share row is health data and is only ever read by the server. Supabase grants new tables to
-- `anon` and `authenticated` through ALTER DEFAULT PRIVILEGES, and those roles reach PostgREST,
-- so the table is locked down here as well as in prisma/rollout/server-only.sql.
ALTER TABLE "TimelineShare" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "TimelineShare" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE "TimelineShare" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE "TimelineShare" FROM authenticated; END IF;
END $$;
