-- The reviewer export names each frozen participant by enrolment index, including after the
-- participant row is deleted. Additive and idempotent, with a backfill for existing freezes.
ALTER TABLE "StudyFreeze" ADD COLUMN IF NOT EXISTS "enrolmentIndex" INTEGER;
UPDATE "StudyFreeze" f
  SET "enrolmentIndex" = p."enrolmentIndex"
  FROM "StudyParticipant" p
  WHERE f."studyId" = p."studyId" AND f."pseudonym" = p."pseudonym" AND f."enrolmentIndex" IS NULL;

-- The daily purge keyset orders by id within the eligible set.
CREATE INDEX IF NOT EXISTS "Study_status_purgedAt_id_idx" ON "Study"("status", "purgedAt", "id");
