-- Lifecycle state that is not derivable from receipts: a stop requested while the lock is still in
-- flight, and the sponsor's report approval. Both are nullable so existing rows stay untouched.
ALTER TABLE "Study" ADD COLUMN IF NOT EXISTS "pendingStopReason" TEXT,
  ADD COLUMN IF NOT EXISTS "pendingStopAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reportApprovedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reportApprovedBy" TEXT;
-- Account deletion clears raw actor references; without this index it scans Study.
CREATE INDEX IF NOT EXISTS "Study_reportApprovedBy_idx" ON "Study"("reportApprovedBy");
