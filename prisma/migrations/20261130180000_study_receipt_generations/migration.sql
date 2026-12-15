-- Deep-reorg recovery reissues a whole receipt subtree as a new generation, keeping the invalidated rows as history.
ALTER TABLE "StudyReceipt" ADD COLUMN IF NOT EXISTS "generation" INTEGER NOT NULL DEFAULT 0;
DROP INDEX IF EXISTS "StudyReceipt_studyId_kind_sequence_key";
DROP INDEX IF EXISTS "StudyReceipt_chainId_signer_evmNonce_key";
CREATE UNIQUE INDEX IF NOT EXISTS "StudyReceipt_studyId_kind_sequence_generation_key" ON "StudyReceipt"("studyId", "kind", "sequence", "generation");
-- A nonce belongs to at most one live receipt. Only an invalidated row may share it, with the
-- reissued ancestor that rebroadcasts the same transaction. (Not expressible in Prisma's schema.)
CREATE UNIQUE INDEX IF NOT EXISTS "StudyReceipt_chainId_signer_evmNonce_live_key" ON "StudyReceipt"("chainId", "signer", "evmNonce") WHERE "state" <> 'INVALIDATED_BY_REORG';
-- Descendant traversal during recovery, the keyset sweep of FINAL receipts per chain (its leading
-- state column also serves worker pick-up), and per-study state reads such as the reviewer export.
CREATE INDEX IF NOT EXISTS "StudyReceipt_studyId_refUid_idx" ON "StudyReceipt"("studyId", "refUid");
CREATE INDEX IF NOT EXISTS "StudyReceipt_state_chainId_id_idx" ON "StudyReceipt"("state", "chainId", "id");
CREATE INDEX IF NOT EXISTS "StudyReceipt_studyId_state_idx" ON "StudyReceipt"("studyId", "state");
DROP INDEX IF EXISTS "StudyReceipt_state_idx";
