import { createHash, createHmac, randomBytes } from 'node:crypto';
import { canonicalJson } from '@/lib/crypto/eas';
import { z } from 'zod';
import { studyChain } from '@/lib/crypto/study-chain';
import { participantDigest, rowsHash } from './analysis';
import { participationDisclosureVersions, studyProtocolV2RecordSchema } from './protocol';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Fields = Record<string, Json>;
export type StudyRecord = Fields & { format: string; nonce: string };
type Kind = 'lock' | 'amendment' | 'report';

const digest = z.string().regex(/^[0-9a-f]{64}$/);
const uid = z.string().regex(/^0x[0-9a-f]{64}$/);
const address = z.string().regex(/^0x[0-9a-fA-F]{40}$/);
const note = z.string().min(1);
const nonceField = digest;
const lockSchema = z.object({
  format: z.literal('datalyst.study-lock.v1'), nonce: nonceField,
  protocol: studyProtocolV2RecordSchema, protocolHash: digest,
  consentVersion: note, consentHashes: z.object({ en: digest, 'pt-BR': digest.optional() }).strict(),
  participationDisclosureHash: digest,
  design: z.discriminatedUnion('type', [z.object({ type: z.literal('within-person-blocks'), blockSize: z.number().int().min(2).max(8).multipleOf(2) }).strict(), z.object({ type: z.literal('parallel-two-arm') }).strict()]),
  seedCommitment: digest,
  signerPolicy: z.object({ chainId: z.number().int().positive(), easAddress: address, lockSchemaUid: uid, amendmentSchemaUid: uid, reportSchemaUid: uid, operatorAddress: address }).strict(),
  predecessor: z.object({ lockUid: uid, commitment: digest }).strict().nullable(),
}).strict().superRefine((value, ctx) => {
  const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
  const error = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (value.protocolHash !== sha256(canonicalJson(value.protocol))) error('protocolHash', 'Protocol hash mismatch');
  if (value.consentVersion !== value.protocol.consent.version) error('consentVersion', 'Consent version mismatch');
  if (value.consentHashes.en !== sha256(value.protocol.consent.texts.en)) error('consentHashes', 'English consent hash mismatch');
  const pt = value.protocol.consent.texts['pt-BR'];
  if (value.consentHashes['pt-BR'] !== (pt === undefined ? undefined : sha256(pt))) error('consentHashes', 'Portuguese consent hash mismatch');
  if (!participationDisclosureVersions.some(text => sha256(text) === value.participationDisclosureHash)) error('participationDisclosureHash', 'Unknown participation disclosure');
  if (canonicalJson(value.design) !== canonicalJson(value.protocol.design)) error('design', 'Design mismatch');
  const policy = value.signerPolicy;
  const supported = (['base', 'base-sepolia'] as const).map(name => studyChain(name)).some(chain => chain.chainId === policy.chainId
    && chain.easAddress.toLowerCase() === policy.easAddress.toLowerCase() && chain.schemaUids.lock === policy.lockSchemaUid
    && chain.schemaUids.amendment === policy.amendmentSchemaUid && chain.schemaUids.report === policy.reportSchemaUid);
  if (!supported) error('signerPolicy', 'Signer policy is not a supported study chain configuration');
});
const allowedChange = z.object({
  path: z.enum(['team.investigator', 'team.coordinator', 'team.participantContact', 'team.incidentContact']),
  before: note, after: note, rationale: note,
}).strict();
const amendmentBase = { format: z.literal('datalyst.study-amendment.v1'), nonce: nonceField, lockUid: uid, previousAmendmentUid: uid.nullable(), effectiveAt: z.iso.datetime() };
const documentationAmendmentSchema = z.object({ ...amendmentBase, changes: z.array(allowedChange).min(1) }).strict();
const rotationAmendmentSchema = z.object({ ...amendmentBase, signerRotation: z.object({ from: address, to: address }).strict().refine(value => value.from.toLowerCase() !== value.to.toLowerCase()) }).strict();
const amendmentSchema = z.union([documentationAmendmentSchema, rotationAmendmentSchema]);
const reportBase = {
  format: z.literal('datalyst.study-report.v1'), nonce: nonceField, lockUid: uid,
  amendmentUids: z.array(uid), supersedes: uid.nullable(),
};
// A report states every flow count; one below minCellSize is 'suppressed' and named in suppressedCells.
const flowCount = z.union([z.number().int().nonnegative(), z.literal('suppressed')]);
const reportFlowCounts = z.object({ enrolled: flowCount, withdrawn: flowCount, completed: flowCount, analysed: flowCount }).strict();
const suppressedCount = z.union([z.number().int().nonnegative(), z.literal('suppressed')]);
const suppressedRatio = z.union([z.number().nonnegative(), z.literal('suppressed')]);
const reportFields = {
  flowCounts: reportFlowCounts, analysisVersion: note, codeHash: digest,
  freeze: z.object({ cutoffDay: z.iso.date(), rowCount: z.number().int().nonnegative(), rowsHash: digest }).strict(),
  auditHead: z.object({ seq: z.number().int().positive(), hash: digest }).strict(),
  missingness: z.record(z.string(), suppressedRatio), deviations: z.record(z.string(), suppressedCount),
  exploratory: z.array(z.string()), suppressedCells: z.array(z.string()), limitations: note,
};
const estimate = z.object({ estimate: z.number().finite(), lower95: z.number().finite(), upper95: z.number().finite() }).strict()
  .refine(v => v.lower95 <= v.estimate && v.estimate <= v.upper95, 'Estimate must lie within lower95 <= estimate <= upper95');
type ReportFlow = { flowCounts: z.infer<typeof reportFlowCounts>; suppressedCells: string[] };
// A flow count is 'suppressed' exactly when its path is listed, and numeric counts never exceed enrolment.
function checkFlowCounts(value: ReportFlow, ctx: z.RefinementCtx) {
  const counts = value.flowCounts;
  for (const [key, count] of Object.entries(counts)) {
    if ((count === 'suppressed') !== value.suppressedCells.includes(`flowCounts.${key}`)) ctx.addIssue({ code: 'custom', path: ['flowCounts', key], message: 'A flow count is suppressed exactly when suppressedCells lists it' });
  }
  const n = (count: number | 'suppressed') => (count === 'suppressed' ? undefined : count);
  const [enrolled, withdrawn, completed, analysed] = [n(counts.enrolled), n(counts.withdrawn), n(counts.completed), n(counts.analysed)];
  if (enrolled !== undefined) {
    for (const [key, count] of [['withdrawn', withdrawn], ['completed', completed], ['analysed', analysed]] as const) {
      if (count !== undefined && count > enrolled) ctx.addIssue({ code: 'custom', path: ['flowCounts', key], message: `${key} exceeds enrolled` });
    }
    if (withdrawn !== undefined && completed !== undefined && withdrawn + completed > enrolled) ctx.addIssue({ code: 'custom', path: ['flowCounts'], message: 'withdrawn + completed exceeds enrolled' });
  }
}
const reportSchema = z.object({ ...reportBase, ...reportFields, outcome: z.literal('reported'), primary: estimate }).strict().superRefine(checkFlowCounts);
const suppressedReportSchema = z.object({ ...reportBase, ...reportFields, outcome: z.literal('reported'), primary: z.literal('suppressed'), suppressionReason: note }).strict().superRefine(checkFlowCounts);
const stopSchema = z.object({ ...reportBase, flowCounts: z.record(z.string(), suppressedCount), suppressedCells: z.array(z.string()).optional(), outcome: z.literal('stopped'), reason: note }).strict();
export const studyRecordSchemas = { lock: lockSchema, amendment: amendmentSchema, report: z.union([reportSchema, suppressedReportSchema, stopSchema]) };

function wellFormed(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = value.charCodeAt(++i);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

function validateStrings(value: unknown): void {
  if (typeof value === 'string') {
    if (!wellFormed(value) || value !== value.normalize('NFC')) throw new Error('Strings must be well-formed NFC');
  } else if (Array.isArray(value)) value.forEach(validateStrings);
  else if (value && typeof value === 'object') Object.entries(value).forEach(([key, item]) => { validateStrings(key); validateStrings(item); });
}

function normalizeJson(value: Json): Json {
  if (typeof value === 'string') {
    if (!wellFormed(value)) throw new Error('Invalid Unicode');
    return value.normalize('NFC');
  }
  if (Array.isArray(value)) return value.map(normalizeJson);
  if (value && typeof value === 'object') {
    if (Object.getPrototypeOf(value) !== Object.prototype) throw new Error('Expected plain object');
    const output: Record<string, Json> = {};
    for (const [key, child] of Object.entries(value)) {
      if (!wellFormed(key)) throw new Error('Invalid Unicode key');
      const normalized = key.normalize('NFC');
      if (Object.hasOwn(output, normalized)) throw new Error('Duplicate normalized key');
      Object.defineProperty(output, normalized, { value: normalizeJson(child), enumerable: true });
    }
    return output;
  }
  return value;
}

function jcs(value: unknown): string { validateStrings(value); return canonicalJson(value); }
const sha = (...chunks: (string | Uint8Array)[]) => {
  const hash = createHash('sha256'); chunks.forEach(chunk => hash.update(chunk)); return hash.digest('hex');
};
const domain = (kind: string) => `datalyst/study/${kind}/v1`;
const raw32 = (hex: string) => {
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error('Expected 32-byte lowercase hex');
  return Buffer.from(hex, 'hex');
};
export const newStudyNonce = () => randomBytes(32).toString('hex');
const build = (kind: Kind, fields: Fields, nonce = newStudyNonce()): StudyRecord => {
  raw32(nonce);
  const record = { ...(normalizeJson(fields) as Fields), format: `datalyst.study-${kind}.v1`, nonce };
  jcs(record);
  return studyRecordSchemas[kind].parse(record) as StudyRecord;
};
export type LockRecordInput = Omit<z.input<typeof lockSchema>, 'format' | 'nonce'>;
export type DocumentationAmendmentInput = Omit<z.input<typeof documentationAmendmentSchema>, 'format' | 'nonce'>;
export type RotationAmendmentInput = Omit<z.input<typeof rotationAmendmentSchema>, 'format' | 'nonce'>;
export type ReportRecordInput = Omit<z.input<typeof reportSchema>, 'format' | 'nonce'> | Omit<z.input<typeof suppressedReportSchema>, 'format' | 'nonce'>;
export type StopRecordInput = Omit<z.input<typeof stopSchema>, 'format' | 'nonce' | 'outcome'>;
export const buildLockRecord = (fields: LockRecordInput, nonce?: string) => build('lock', fields as Fields, nonce);
export const buildAmendmentRecord = (fields: DocumentationAmendmentInput | RotationAmendmentInput, nonce?: string) => build('amendment', fields as Fields, nonce);
export const buildReportRecord = (fields: ReportRecordInput, nonce?: string) => build('report', fields as Fields, nonce);
export const buildStopRecord = (fields: StopRecordInput, nonce?: string) => build('report', { ...fields, outcome: 'stopped' }, nonce);
export function studyCommitment(kind: Kind, record: StudyRecord): string {
  if (record.format !== `datalyst.study-${kind}.v1`) throw new Error('Record kind mismatch');
  raw32(record.nonce);
  return sha(domain(kind), Buffer.from([0]), jcs(record));
}
export const seedCommitment = (seed: Uint8Array) => {
  if (seed.length !== 32) throw new Error('Seed must be 32 bytes');
  return sha(domain('seed'), Buffer.from([0]), seed);
};
// The freeze digests live in the public analysis module so the verifier and the report share one
// implementation. Re-exported here because the record builders and vectors import them from here.
export { participantDigest, rowsHash };
export const actorDigest = (key: Uint8Array, userId: string) => createHmac('sha256', key).update(userId).digest('hex');
export const auditEventHash = (prevHash: string, event: Fields) => {
  const { hash: _hash, actorRef: _actorRef, ...hashedEvent } = event;
  void _hash; void _actorRef;
  if (hashedEvent.prevHash !== undefined && hashedEvent.prevHash !== prevHash) throw new Error('Audit previous hash mismatch');
  return sha(raw32(prevHash), jcs({ ...hashedEvent, prevHash }));
};
