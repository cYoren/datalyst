import { createHmac, randomBytes } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { canonicalJson } from '@/lib/crypto/eas';
import { actorDigest, auditEventHash } from './records';

type Tx = Prisma.TransactionClient;
export type AuditActorKind = 'human' | 'agent';

export type AuditInput = {
  studyId: string;
  type: string;
  actorRole: string;
  actorKind?: AuditActorKind;
  actorRef?: string | null;
  apiKeyId?: string | null;
  // Never hashed: restricted free text, cleared by the retention purge.
  restrictedText?: string | null;
  payload?: Record<string, unknown>;
};

export async function appendAuditEvent(tx: Tx, input: AuditInput) {
  const kind = input.actorKind ?? 'human';
  if (kind === 'agent' && !input.apiKeyId) throw new Error('Agent audit events require an API key id');
  await tx.$queryRaw`SELECT "id" FROM "Study" WHERE "id" = ${input.studyId} FOR UPDATE`;
  const study = await tx.study.findUniqueOrThrow({ where: { id: input.studyId }, select: { studyAuditKey: true } });
  const auditKey = study.studyAuditKey ?? randomBytes(32);
  if (!study.studyAuditKey) await tx.study.update({ where: { id: input.studyId }, data: { studyAuditKey: auditKey } });
  const previous = await tx.studyAuditEvent.findFirst({ where: { studyId: input.studyId }, orderBy: { seq: 'desc' }, select: { seq: true, hash: true } });
  const seq = (previous?.seq ?? 0) + 1;
  const prevHash = previous?.hash ?? '00'.repeat(32);
  const payload = input.payload ?? {};
  const event = { seq, type: input.type, actorRole: input.actorRole, actorKind: kind, ...(input.apiKeyId ? { apiKeyId: input.apiKeyId } : {}), actorDigest: actorDigest(auditKey, input.actorRef ?? ''), payload, prevHash };
  const hash = auditEventHash(prevHash, event as never);
  return tx.studyAuditEvent.create({ data: { studyId: input.studyId, seq, type: input.type, actorRole: input.actorRole, actorKind: kind, apiKeyId: input.apiKeyId ?? null, actorDigest: event.actorDigest, actorRef: input.actorRef ?? null, restrictedText: input.restrictedText ?? null, payload: JSON.parse(canonicalJson(payload)), prevHash, hash } });
}

export function auditGenesis() { return '00'.repeat(32); }

export function verifyAuditEvent(previousHash: string, event: { hash: string; actorRef?: string | null; [key: string]: unknown }) {
  const { id: _id, studyId: _studyId, createdAt: _createdAt, apiKeyId: persistedApiKeyId, restrictedText: _restrictedText, ...rest } = event;
  const hashedEvent = persistedApiKeyId === null ? rest : { ...rest, apiKeyId: persistedApiKeyId };
  void _id; void _studyId; void _createdAt; void _restrictedText;
  return auditEventHash(previousHash, hashedEvent as never) === event.hash;
}

export function auditActorDigest(key: Uint8Array, actorRef: string) {
  return createHmac('sha256', key).update(actorRef).digest('hex');
}
