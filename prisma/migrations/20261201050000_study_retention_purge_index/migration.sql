-- A4 retention purge: the daily candidate scan filters on status and purgedAt.
-- Additive and idempotent; replaying it on an already-indexed database is a no-op.
CREATE INDEX IF NOT EXISTS "Study_status_purgedAt_idx" ON "Study"("status", "purgedAt");
