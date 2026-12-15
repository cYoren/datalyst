import { createHash } from 'node:crypto';
import { canonicalJson } from '@/lib/crypto/eas';
import { auditEventHash, buildAmendmentRecord, buildLockRecord, buildReportRecord, buildStopRecord, participantDigest, rowsHash, seedCommitment, studyCommitment } from './records';
import { lockFixture, amendmentFixture, reportFixture } from './record-fixture';

const hex = (value: string) => Buffer.from(value, 'utf8').toString('hex');
const domain = (kind: string) => Buffer.from(`datalyst/study/${kind}/v1\0`, 'utf8');
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
export function generateStudyVectors() {
  const nonce = '01'.repeat(32);
  const lock = buildLockRecord(lockFixture, nonce);
  const amendment = buildAmendmentRecord(amendmentFixture, nonce);
  const { changes: _, ...base } = amendmentFixture; void _;
  const rotation = buildAmendmentRecord({ ...base, signerRotation: { from: `0x${'01'.repeat(20)}`, to: `0x${'02'.repeat(20)}` } }, nonce);
  const report = buildReportRecord(reportFixture, nonce);
  const { suppressionReason: _suppression, ...reportBase } = reportFixture; void _suppression;
  const reported = buildReportRecord({ ...reportBase, primary: { estimate: 1, lower95: 0.5, upper95: 1.5 } }, nonce);
  const stop = buildStopRecord({ lockUid: reportFixture.lockUid, amendmentUids: [], supersedes: null, flowCounts: { enrolled: 5 }, reason: 'other' }, nonce);
  const seed = Buffer.alloc(32, 3);
  const rowNonce = Buffer.alloc(32, 4);
  const rows = [{ day: 0, condition: 'A', value: 1 }];
  const pseudonym = 'synthetic-1';
  const participant = participantDigest(rowNonce, pseudonym, rows);
  const records = { lock, amendment, rotation, report, reported, stop };
  const commitments = Object.fromEntries(Object.entries(records).map(([name, record]) => {
    const kind = name === 'rotation' ? 'amendment' : name === 'stop' || name === 'reported' ? 'report' : name as 'lock' | 'amendment' | 'report';
    const bytes = Buffer.concat([domain(kind), Buffer.from(canonicalJson(record))]);
    return [name, { record, preimageHex: bytes.toString('hex'), commitment: studyCommitment(kind, record) }];
  }));
  const genesis = '00'.repeat(32);
  const events = [{ seq: 1, type: 'LOCK_REQUESTED' }, { seq: 2, type: 'LOCK_APPROVED' }, { seq: 3, type: 'ENROLMENT_OPENED' }];
  let prevHash = genesis;
  const chain = events.map(event => {
    const previous = prevHash;
    const preimageHex = `${previous}${hex(canonicalJson({ ...event, prevHash: previous }))}`;
    prevHash = auditEventHash(previous, event);
    return { event, prevHash: previous, preimageHex, hash: prevHash };
  });
  const lockBytes = Buffer.from(commitments.lock.preimageHex, 'hex');
  const changed = Buffer.from(lockBytes); changed[changed.length - 1] ^= 1;
  const wrongDomain = Buffer.concat([domain('report'), Buffer.from(canonicalJson(lock))]);
  const rowPreimage = Buffer.concat([domain('rows'), rowNonce, Buffer.from(canonicalJson({ pseudonym, rows }))]);
  const sortedDigests = [participant];
  const normalized = buildAmendmentRecord({ ...amendmentFixture, changes: [{ ...amendmentFixture.changes[0], after: 'Cafe\u0301' }] }, nonce);
  return {
    records: { commitments, seed: seed.toString('hex'), seedPreimageHex: Buffer.concat([domain('seed'), seed]).toString('hex'), seedCommitment: seedCommitment(seed) },
    freeze: { pseudonym, rows, rowNonce: rowNonce.toString('hex'), preimageHex: rowPreimage.toString('hex'), participantDigest: participant, rowsHashPreimageHex: hex(canonicalJson(sortedDigests)), rowsHash: rowsHash(sortedDigests) },
    audit: { genesis, events: chain },
    negative: { changedRecordPreimageHex: changed.toString('hex'), changedCommitment: hash(changed), wrongDomainPreimageHex: wrongDomain.toString('hex'), wrongDomainCommitment: hash(wrongDomain), loneSurrogate: '\ud800', normalizedRecord: normalized },
  };
}
