import { describe, expect, it } from 'vitest';
import { canonicalJson } from '@/lib/crypto/eas';
import { auditEventHash, buildAmendmentRecord, buildLockRecord, buildReportRecord, participantDigest, rowsHash, seedCommitment, studyCommitment } from './records';
import { amendmentFixture, lockFixture, reportFixture } from './record-fixture';

describe('study record encoding', () => {
  it('rejects a primary estimate outside its interval', () => {
    const { suppressionReason: _reason, ...base } = reportFixture; void _reason;
    const report = (primary: { estimate: number; lower95: number; upper95: number }) => buildReportRecord({ ...base, primary } as never, '00'.repeat(32));
    expect(() => report({ estimate: 1, lower95: 0.5, upper95: 1.5 })).not.toThrow();
    expect(() => report({ estimate: 1, lower95: 0.5, upper95: 1 })).not.toThrow();
    expect(() => report({ estimate: 2, lower95: 0.5, upper95: 1.5 })).toThrow();
    expect(() => report({ estimate: 1, lower95: 1.5, upper95: 0.5 })).toThrow();
  });
  it('requires every report flow count, lists suppressed ones and a positive audit head', () => {
    const report = (fields: object) => buildReportRecord({ ...reportFixture, ...fields } as never, '00'.repeat(32));
    expect(() => report({})).not.toThrow();
    expect(() => report({ flowCounts: { enrolled: 5 } })).toThrow();
    expect(() => report({ flowCounts: { ...reportFixture.flowCounts, extra: 1 } })).toThrow();
    expect(() => report({ suppressedCells: [] })).toThrow();
    expect(() => report({ auditHead: { ...reportFixture.auditHead, seq: 0 } })).toThrow();
    expect(() => report({ suppressedCells: ['flowCounts.withdrawn', 'flowCounts.completed'] })).toThrow();
    expect(() => report({ flowCounts: { ...reportFixture.flowCounts, analysed: 6 } })).toThrow();
    expect(() => report({ flowCounts: { enrolled: 5, withdrawn: 1, completed: 5, analysed: 5 }, suppressedCells: [] })).toThrow();
    expect(() => report({ flowCounts: { enrolled: 5, withdrawn: 1, completed: 4, analysed: 4 }, suppressedCells: [] })).not.toThrow();
  });
  it('accepts only a participation disclosure that was actually shipped', () => {
    expect(() => buildLockRecord({ ...lockFixture, participationDisclosureHash: 'ab'.repeat(32) })).toThrow();
  });
  it('accepts only a supported study chain configuration as signer policy', () => {
    const lock = (policy: object) => buildLockRecord({ ...lockFixture, signerPolicy: { ...lockFixture.signerPolicy, ...policy } });
    expect(() => lock({ chainId: 8453 })).not.toThrow();
    expect(() => lock({ chainId: 1 })).toThrow();
    expect(() => lock({ easAddress: `0x${'11'.repeat(20)}` })).toThrow();
    expect(() => lock({ reportSchemaUid: lockFixture.signerPolicy.lockSchemaUid })).toThrow();
  });
  it('matches RFC 8785 number and escaping examples', () => {
    expect(canonicalJson({ numbers: [333333333.33333329, 1e30, 4.5, 2e-3, 1e-27], string: '\u20ac$\u000f\nA\'B\"\\\"/' })).toBe('{"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],"string":"€$\\u000f\\nA\'B\\\"\\\\\\\"/"}');
  });
  it('separates domains and validates nonces and strings', () => {
    const lock = buildLockRecord(lockFixture, '00'.repeat(32));
    expect(studyCommitment('lock', lock)).toMatch(/^[a-f0-9]{64}$/);
    expect(() => studyCommitment('report', lock)).toThrow();
    expect(() => buildLockRecord({ ...lockFixture, protocolHash: '\ud800' })).toThrow();
    expect(() => seedCommitment(Buffer.alloc(31))).toThrow();
    expect(seedCommitment(Buffer.alloc(32))).not.toBe(studyCommitment('lock', lock));
  });
  it('hashes sorted participant digests and audit genesis', () => {
    const a = participantDigest(Buffer.alloc(32), 'a', []);
    const b = participantDigest(Buffer.alloc(32, 1), 'b', []);
    expect(rowsHash([a, b])).toBe(rowsHash([b, a]));
    expect(auditEventHash('00'.repeat(32), { seq: 1 })).toMatch(/^[a-f0-9]{64}$/);
    expect(auditEventHash('00'.repeat(32), { seq: 1, actorRef: 'private', hash: 'ignored' })).toBe(auditEventHash('00'.repeat(32), { seq: 1 }));
  });
  it('restricts amendments to documentation contacts or signer rotation alone', () => {
    expect(() => buildAmendmentRecord(amendmentFixture)).not.toThrow();
    // @ts-expect-error Deliberately exercise untrusted invalid input.
    expect(() => buildAmendmentRecord({ ...amendmentFixture, changes: [{ ...amendmentFixture.changes[0], path: 'outcome.min' }] })).toThrow();
    const { changes: _, ...base } = amendmentFixture; void _;
    const signerRotation = { from: `0x${'01'.repeat(20)}`, to: `0x${'02'.repeat(20)}` };
    expect(() => buildAmendmentRecord({ ...base, signerRotation })).not.toThrow();
    expect(() => buildAmendmentRecord({ ...amendmentFixture, signerRotation })).toThrow();
  });
  it('normalizes well-formed record strings and rejects incomplete records', () => {
    const input = { ...amendmentFixture, changes: [{ ...amendmentFixture.changes[0], after: 'Cafe\u0301' }] };
    expect(JSON.stringify(buildAmendmentRecord(input))).toContain('Café');
    // @ts-expect-error Deliberately exercise untrusted invalid input.
    expect(() => buildLockRecord({})).toThrow();
    expect(() => buildLockRecord({ ...lockFixture, protocolHash: '00'.repeat(32) })).toThrow();
    expect(() => buildLockRecord({ ...lockFixture, consentVersion: 'different' })).toThrow();
  });
});
