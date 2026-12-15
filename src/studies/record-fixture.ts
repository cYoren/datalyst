/** Synthetic contract example; no participant or account data. */
import { createHash } from 'node:crypto';
import { canonicalJson } from '@/lib/crypto/eas';
import { STUDY_SCHEMA_UIDS } from '@/lib/crypto/study-chain';
import { participationDisclosure } from './protocol';
import type { LockRecordInput, DocumentationAmendmentInput, ReportRecordInput } from './records';
export const protocolFixture: LockRecordInput['protocol'] = {
  schemaVersion: 'datalyst.study.v2', hypothesis: 'A sample hypothesis', startDate: '2099-01-01', durationDays: 14,
  intervention: { name: 'Activity', a: 'Rest', b: 'Walk' },
  team: { sponsor: 'Sponsor', investigator: 'Investigator', coordinator: 'Coordinator', participantContact: 'Contact', incidentContact: 'Safety' },
  ethics: { determination: 'Approved', approvingBody: 'Board', reference: '123' },
  eligibility: { inclusion: 'Adults', exclusion: 'None', minAge: 18, questions: [], maxConcurrentStudies: 1 },
  consent: { version: '1', texts: { en: 'I understand this is a voluntary research study.' } },
  design: { type: 'within-person-blocks', blockSize: 4 },
  outcome: { name: 'Focus', unit: 'points', min: 0, max: 10, windowDays: 1 },
  analysis: { primary: 'mean-difference-B-minus-A/DL-v1', exploratory: [], targetSampleSize: 20, sampleSizeRationale: 'Pilot', cutoffGraceDays: 2, minCellSize: 5 },
  compensation: { type: 'none' }, retention: { withdrawalData: 'exclude-all', months: 12 },
};
const h = '02'.repeat(32);
const uid = `0x${h}`;
export const lockFixture: LockRecordInput = {
  protocol: protocolFixture, protocolHash: createHash('sha256').update(canonicalJson(protocolFixture)).digest('hex'), consentVersion: '1', consentHashes: { en: createHash('sha256').update(protocolFixture.consent.texts.en).digest('hex') },
  participationDisclosureHash: createHash('sha256').update(participationDisclosure).digest('hex'), design: protocolFixture.design, seedCommitment: createHash('sha256').update('datalyst/study/seed/v1\0').update(Buffer.alloc(32, 3)).digest('hex'),
  signerPolicy: { chainId: 84532, easAddress: '0x4200000000000000000000000000000000000021', lockSchemaUid: STUDY_SCHEMA_UIDS.lock, amendmentSchemaUid: STUDY_SCHEMA_UIDS.amendment, reportSchemaUid: STUDY_SCHEMA_UIDS.report, operatorAddress: `0x${'02'.repeat(20)}` }, predecessor: null,
};
export const amendmentFixture: DocumentationAmendmentInput = { lockUid: uid, previousAmendmentUid: null, effectiveAt: '2099-01-01T00:00:00Z', changes: [{ path: 'team.coordinator', before: 'Before', after: 'After', rationale: 'Correction' }] };
export const reportFixture = { lockUid: uid, amendmentUids: [], supersedes: null, flowCounts: { enrolled: 5, withdrawn: 'suppressed', completed: 5, analysed: 5 }, outcome: 'reported', analysisVersion: '1', codeHash: h, freeze: { cutoffDay: '2099-01-01', rowCount: 5, rowsHash: h }, auditHead: { seq: 1, hash: h }, missingness: {}, deviations: {}, exploratory: [], suppressedCells: ['flowCounts.withdrawn'], limitations: 'Synthetic', primary: 'suppressed', suppressionReason: 'Small sample' } satisfies ReportRecordInput;
