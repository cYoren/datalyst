-- Additive v2 contract. Apply only after review, never with db push.
ALTER TYPE "StudyStatus" ADD VALUE IF NOT EXISTS 'AWAITING_APPROVAL';
ALTER TYPE "StudyStatus" ADD VALUE IF NOT EXISTS 'PUBLISHING';
ALTER TYPE "StudyStatus" ADD VALUE IF NOT EXISTS 'LOCKED';
ALTER TYPE "StudyStatus" ADD VALUE IF NOT EXISTS 'COLLECTING';
ALTER TYPE "StudyStatus" ADD VALUE IF NOT EXISTS 'ANALYSIS';
ALTER TYPE "StudyStatus" ADD VALUE IF NOT EXISTS 'REPORTED';
ALTER TYPE "StudyStatus" ADD VALUE IF NOT EXISTS 'STOPPED';
ALTER TYPE "StudyRole" ADD VALUE IF NOT EXISTS 'SPONSOR';
ALTER TYPE "StudyRole" ADD VALUE IF NOT EXISTS 'COORDINATOR';
ALTER TYPE "StudyRole" ADD VALUE IF NOT EXISTS 'REVIEWER';
DO $$ BEGIN CREATE TYPE "StudyReceiptState" AS ENUM ('INTENT', 'SIGNED', 'BROADCAST', 'INCLUDED', 'FINAL', 'NEEDS_ATTENTION', 'INVALIDATED_BY_REORG'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "Study" ADD COLUMN IF NOT EXISTS "protocolVersion" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "lockRecord" JSONB, ADD COLUMN IF NOT EXISTS "commitment" TEXT,
  ADD COLUMN IF NOT EXISTS "chainId" INTEGER, ADD COLUMN IF NOT EXISTS "signer" TEXT,
  ADD COLUMN IF NOT EXISTS "sponsorApprovedAt" TIMESTAMP(3), ADD COLUMN IF NOT EXISTS "sponsorApprovedBy" TEXT,
  ADD COLUMN IF NOT EXISTS "pausedAt" TIMESTAMP(3), ADD COLUMN IF NOT EXISTS "pauseReason" TEXT,
  ADD COLUMN IF NOT EXISTS "supersedingReportDue" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "purgedAt" TIMESTAMP(3), ADD COLUMN IF NOT EXISTS "predecessorStudyId" TEXT,
  ADD COLUMN IF NOT EXISTS "studyAuditKey" BYTEA, ADD COLUMN IF NOT EXISTS "allocationSeed" BYTEA;
ALTER TABLE "StudyParticipant" ADD COLUMN IF NOT EXISTS "withdrawalReason" TEXT, ADD COLUMN IF NOT EXISTS "enrolmentIndex" INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS "StudyParticipant_studyId_enrolmentIndex_key" ON "StudyParticipant"("studyId", "enrolmentIndex");
ALTER TABLE "StudyConsent" ADD COLUMN IF NOT EXISTS "lockCommitment" TEXT, ADD COLUMN IF NOT EXISTS "consentVersion" TEXT,
  ADD COLUMN IF NOT EXISTS "locale" TEXT, ADD COLUMN IF NOT EXISTS "consentHash" TEXT, ADD COLUMN IF NOT EXISTS "eligibilityAnswers" JSONB;

CREATE TABLE IF NOT EXISTS "StudyReceipt" (
  "id" TEXT PRIMARY KEY, "studyId" TEXT NOT NULL, "kind" TEXT NOT NULL, "sequence" INTEGER NOT NULL,
  "state" "StudyReceiptState" NOT NULL DEFAULT 'INTENT', "record" JSONB NOT NULL, "commitment" TEXT NOT NULL,
  "refUid" TEXT NOT NULL, "chainId" INTEGER NOT NULL, "signer" TEXT NOT NULL, "evmNonce" BIGINT,
  "rawTransaction" TEXT, "transactionHashes" JSONB, "uid" TEXT, "blockNumber" BIGINT, "blockHash" TEXT,
  "reissueOfId" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
-- Superseded by 20261130180000_study_receipt_generations. A replay after that migration must not
-- recreate them, or reissued receipts (same sequence, next generation) would abort the rollout.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'StudyReceipt' AND column_name = 'generation') THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "StudyReceipt_studyId_kind_sequence_key" ON "StudyReceipt"("studyId", "kind", "sequence");
    CREATE UNIQUE INDEX IF NOT EXISTS "StudyReceipt_chainId_signer_evmNonce_key" ON "StudyReceipt"("chainId", "signer", "evmNonce");
  END IF;
END $$;
ALTER TABLE "StudyReceipt" ADD COLUMN IF NOT EXISTS "attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "lastError" TEXT, ADD COLUMN IF NOT EXISTS "includedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "finalAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "StudyReceipt_state_idx" ON "StudyReceipt"("state");
CREATE INDEX IF NOT EXISTS "StudyReceipt_reissueOfId_idx" ON "StudyReceipt"("reissueOfId");
DO $$ BEGIN ALTER TABLE "StudyReceipt" ADD CONSTRAINT "StudyReceipt_studyId_fkey" FOREIGN KEY ("studyId") REFERENCES "Study"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "StudyReceipt" ADD CONSTRAINT "StudyReceipt_reissueOfId_fkey" FOREIGN KEY ("reissueOfId") REFERENCES "StudyReceipt"("id") ON DELETE NO ACTION ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "StudyAuditEvent" (
  "id" TEXT PRIMARY KEY, "studyId" TEXT NOT NULL, "seq" INTEGER NOT NULL, "type" TEXT NOT NULL,
  "actorRole" TEXT NOT NULL, "actorKind" TEXT NOT NULL, "apiKeyId" TEXT, "actorDigest" TEXT NOT NULL,
  "actorRef" TEXT, "payload" JSONB NOT NULL, "prevHash" TEXT NOT NULL, "hash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "StudyAuditEvent_studyId_seq_key" ON "StudyAuditEvent"("studyId", "seq");
CREATE INDEX IF NOT EXISTS "StudyAuditEvent_studyId_createdAt_idx" ON "StudyAuditEvent"("studyId", "createdAt");
-- Account deletion clears these raw references; without indexes it scans both tables inside its transaction.
CREATE INDEX IF NOT EXISTS "StudyAuditEvent_actorRef_idx" ON "StudyAuditEvent"("actorRef");
CREATE INDEX IF NOT EXISTS "Study_sponsorApprovedBy_idx" ON "Study"("sponsorApprovedBy");
DO $$ BEGIN ALTER TABLE "StudyAuditEvent" ADD CONSTRAINT "StudyAuditEvent_studyId_fkey" FOREIGN KEY ("studyId") REFERENCES "Study"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "StudyFreeze" (
  "id" TEXT PRIMARY KEY, "studyId" TEXT NOT NULL, "pseudonym" TEXT NOT NULL, "participantDigest" TEXT NOT NULL,
  "rows" JSONB, "rowNonce" BYTEA, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "StudyFreeze_studyId_pseudonym_key" ON "StudyFreeze"("studyId", "pseudonym");
DO $$ BEGIN ALTER TABLE "StudyFreeze" ADD CONSTRAINT "StudyFreeze_studyId_fkey" FOREIGN KEY ("studyId") REFERENCES "Study"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "StudyReceipt" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudyAuditEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudyFreeze" ENABLE ROW LEVEL SECURITY;
DO $$ DECLARE client_role TEXT; table_name TEXT; column_names TEXT; grantee TEXT; BEGIN
  FOREACH table_name IN ARRAY ARRAY['StudyReceipt', 'StudyAuditEvent', 'StudyFreeze'] LOOP
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO column_names
      FROM pg_attribute WHERE attrelid = to_regclass(format('public.%I', table_name)) AND attnum > 0 AND NOT attisdropped;
    FOREACH client_role IN ARRAY ARRAY['PUBLIC', 'anon', 'authenticated'] LOOP
      IF client_role = 'PUBLIC' OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname = client_role) THEN
        grantee := CASE WHEN client_role = 'PUBLIC' THEN 'PUBLIC' ELSE quote_ident(client_role) END;
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %s', table_name, grantee);
        EXECUTE format('REVOKE ALL (%s) ON TABLE public.%I FROM %s', column_names, table_name, grantee);
      END IF;
    END LOOP;
  END LOOP;
END $$;
