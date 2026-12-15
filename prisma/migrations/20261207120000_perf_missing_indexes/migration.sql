-- Add missing composite and retention/lookup indexes identified in org-wide DB audit.
-- Idempotent so it is safe against any already-synced Postgres instance.

-- Hot query: GET /api/medications/doses filters by (userId, medicationId) and sorts by occurredAt DESC.
CREATE INDEX IF NOT EXISTS "MedicationDose_userId_medicationId_occurredAt_idx"
  ON "MedicationDose" ("userId", "medicationId", "occurredAt");

-- Hot query: publicStudyReport looks up FINAL study receipts by uid.
CREATE INDEX IF NOT EXISTS "StudyReceipt_uid_state_idx"
  ON "StudyReceipt" ("uid", "state");

-- Hot query: /api/logs and session analytics filter by userId and sort by timestamp DESC.
CREATE INDEX IF NOT EXISTS "AppSessionLog_userId_timestamp_idx"
  ON "AppSessionLog" ("userId", "timestamp");

-- Retention sweep queries in src/lib/retention.ts (avoid sequential scans on cron cleanup).
CREATE INDEX IF NOT EXISTS "UserEvent_timestamp_idx"
  ON "UserEvent" ("timestamp");

CREATE INDEX IF NOT EXISTS "ApiKeyEvent_createdAt_idx"
  ON "ApiKeyEvent" ("createdAt");

CREATE INDEX IF NOT EXISTS "ApiKeyUsage_windowStart_idx"
  ON "ApiKeyUsage" ("windowStart");

CREATE INDEX IF NOT EXISTS "ConnectCode_expiresAt_idx"
  ON "ConnectCode" ("expiresAt");

CREATE INDEX IF NOT EXISTS "TimelineShare_revokedAt_idx"
  ON "TimelineShare" ("revokedAt");

CREATE INDEX IF NOT EXISTS "InsightsCache_expiresAt_idx"
  ON "InsightsCache" ("expiresAt");
