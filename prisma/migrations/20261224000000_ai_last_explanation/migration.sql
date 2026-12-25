-- Track the last successful AI explanation so the Free weekly quota can be enforced.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "aiLastExplanationAt" TIMESTAMP(3);
