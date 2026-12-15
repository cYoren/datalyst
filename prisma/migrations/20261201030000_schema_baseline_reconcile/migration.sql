-- Reconcile the long-standing drift between the baseline migrations and schema.prisma on tables
-- outside the study package. The schema has asked for these since before DR1; without this, a fresh
-- prune/migrate and prisma migrate diff disagree. Idempotent so the rollout replay stays safe.
ALTER TABLE "ApiKeyEvent" DROP CONSTRAINT IF EXISTS "ApiKeyEvent_apiKeyId_fkey";
ALTER TABLE "ApiKeyUsage" DROP CONSTRAINT IF EXISTS "ApiKeyUsage_apiKeyId_fkey";
ALTER TABLE "ConnectCode" DROP CONSTRAINT IF EXISTS "ConnectCode_userId_fkey";
DROP INDEX IF EXISTS "Experiment_dependentId_idx";
DROP INDEX IF EXISTS "Experiment_independentId_idx";
CREATE INDEX IF NOT EXISTS "Experiment_slug_idx" ON "Experiment"("slug");
CREATE INDEX IF NOT EXISTS "Protocol_slug_idx" ON "Protocol"("slug");
CREATE INDEX IF NOT EXISTS "User_email_idx" ON "User"("email");
DO $$ BEGIN
  ALTER TABLE "ApiKeyUsage" ADD CONSTRAINT "ApiKeyUsage_apiKeyId_fkey" FOREIGN KEY ("apiKeyId") REFERENCES "ApiKey"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "ConnectCode" ADD CONSTRAINT "ConnectCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "ApiKeyEvent" ADD CONSTRAINT "ApiKeyEvent_apiKeyId_fkey" FOREIGN KEY ("apiKeyId") REFERENCES "ApiKey"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
