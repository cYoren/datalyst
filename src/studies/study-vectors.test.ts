// @vitest-environment node
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateStudyVectors } from './study-vectors';
import { studyCommitment } from './records';
import canonicalize from 'canonicalize';
import { canonicalJson } from '@/lib/crypto/eas';

describe('study vectors', () => {
  it('regenerates the committed vectors exactly', () => {
    for (const [name, value] of Object.entries(generateStudyVectors())) {
      expect(`${JSON.stringify(value, null, 2)}\n`).toBe(readFileSync(`verifier/vectors/${name}.json`, 'utf8'));
    }
  });
  it('commits to the exact bytes and detects changes and wrong domains', () => {
    const { records, negative, audit, freeze } = generateStudyVectors();
    const sha = (value: string) => createHash('sha256').update(Buffer.from(value, 'hex')).digest('hex');
    for (const item of Object.values(records.commitments)) expect(sha(item.preimageHex)).toBe(item.commitment);
    expect(negative.changedCommitment).not.toBe(records.commitments.lock.commitment);
    expect(negative.wrongDomainCommitment).not.toBe(records.commitments.lock.commitment);
    expect(sha(negative.changedRecordPreimageHex)).toBe(negative.changedCommitment);
    for (const event of audit.events) expect(sha(event.preimageHex)).toBe(event.hash);
    expect(sha(records.seedPreimageHex)).toBe(records.seedCommitment);
    expect(sha(freeze.preimageHex)).toBe(freeze.participantDigest);
    expect(sha(freeze.rowsHashPreimageHex)).toBe(freeze.rowsHash);
    expect(records.commitments.lock.record.seedCommitment).toBe(records.seedCommitment);
  });
  it('carries a real lone surrogate that commitments reject', () => {
    const { records, negative } = generateStudyVectors();
    const fromFile = JSON.parse(readFileSync('verifier/vectors/negative.json', 'utf8')).loneSurrogate as string;
    for (const value of [negative.loneSurrogate, fromFile]) {
      expect(value).toHaveLength(1);
      expect(value.isWellFormed()).toBe(false);
      const record = { ...records.commitments.lock.record, protocolHash: value };
      expect(() => studyCommitment('lock', record as never)).toThrow();
    }
  });
  it('matches an independent RFC 8785 canonicalizer', () => {
    const { records } = generateStudyVectors();
    for (const { record } of Object.values(records.commitments)) {
      expect(canonicalJson(record)).toBe(canonicalize(record));
    }
  });
});
