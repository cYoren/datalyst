-- Public result cards for a correlation or consistency summary.
--
-- The URL token is never stored: `tokenHash` holds its SHA-256, so a database dump cannot be
-- turned back into working links. `payload` is the privacy-safe summary the owner chose to
-- share, frozen at creation time.
CREATE TABLE IF NOT EXISTS "ShareCard" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "lastViewedAt" TIMESTAMP(3),
  "viewCount" INTEGER NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS "ShareCard_tokenHash_key" ON "ShareCard"("tokenHash");
CREATE INDEX IF NOT EXISTS "ShareCard_userId_createdAt_idx" ON "ShareCard"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "ShareCard_expiresAt_idx" ON "ShareCard"("expiresAt");
CREATE INDEX IF NOT EXISTS "ShareCard_revokedAt_idx" ON "ShareCard"("revokedAt");

DO $$ BEGIN
  ALTER TABLE "ShareCard" ADD CONSTRAINT "ShareCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- A share row is health data and is only ever read by the server. Supabase grants new tables to
-- `anon` and `authenticated` through ALTER DEFAULT PRIVILEGES, and those roles reach PostgREST,
-- so the table is locked down here as well as in prisma/rollout/server-only.sql.
ALTER TABLE "ShareCard" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ShareCard" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE "ShareCard" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE "ShareCard" FROM authenticated; END IF;
END $$;
