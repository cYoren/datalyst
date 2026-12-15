-- Restricted free text (for example a deviation note) is kept outside the hashed audit event and
-- cleared by the retention purge, like actorRef.
ALTER TABLE "StudyAuditEvent" ADD COLUMN IF NOT EXISTS "restrictedText" TEXT;
