import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canonicalJson } from '../lib/jcs.mjs';
import {
  auditEventHash, participantDigest, rowsHash, seedCommitment, studyCommitment,
} from '../lib/hash.mjs';
import { parseJsonStrict } from '../lib/json.mjs';
import { readVector } from '../testing.mjs';

test('JCS sorts keys and keeps array order', () => {
  assert.equal(canonicalJson({ b: 2, a: 1 }), '{"a":1,"b":2}');
  assert.equal(canonicalJson({ z: [3, 1], a: { d: null, c: true } }), '{"a":{"c":true,"d":null},"z":[3,1]}');
});

test('JCS uses the ECMAScript number form RFC 8785 requires', () => {
  assert.throws(() => canonicalJson(1e21), /safe integer/);
  assert.equal(canonicalJson(Number.MAX_SAFE_INTEGER), String(Number.MAX_SAFE_INTEGER));
  assert.equal(canonicalJson(1e-7), '1e-7');
  assert.equal(canonicalJson(-0), '0');
  assert.equal(canonicalJson(1.5), '1.5');
  assert.throws(() => canonicalJson(Number.POSITIVE_INFINITY), /non-finite/);
  assert.throws(() => canonicalJson(Number.NaN), /non-finite/);
});

test('JCS escapes strings as JSON.stringify does and rejects lone surrogates', () => {
  assert.equal(canonicalJson('a"b\\c\n'), JSON.stringify('a"b\\c\n'));
  assert.equal(canonicalJson('café'), '"café"');
  assert.throws(() => canonicalJson('\ud800'), /surrogate/);
  assert.throws(() => canonicalJson({ ['\udc00']: 1 }), /surrogate/);
  assert.throws(() => canonicalJson(undefined), /undefined/);
});

test('record commitments reproduce the merged implementation vectors', () => {
  const vectors = readVector('records.json');
  const kinds = { lock: 'lock', amendment: 'amendment', rotation: 'amendment', report: 'report', reported: 'report', stop: 'report' };
  for (const [name, vector] of Object.entries(vectors.commitments)) {
    assert.equal(studyCommitment(kinds[name], vector.record), vector.commitment, `${name} commitment`);
    const preimage = Buffer.from(vector.preimageHex, 'hex');
    assert.equal(preimage.toString('utf8').startsWith(`datalyst/study/${kinds[name]}/v1\u0000`), true);
  }
});

test('seed commitment reproduces the merged implementation vector', () => {
  const vectors = readVector('records.json');
  assert.equal(seedCommitment(Buffer.from(vectors.seed, 'hex')), vectors.seedCommitment);
});

test('audit vectors reproduce the hash chain from genesis', () => {
  const vectors = readVector('audit.json');
  let previous = vectors.genesis;
  for (const vector of vectors.events) {
    assert.equal(vector.prevHash, previous);
    const recomputed = auditEventHash(previous, { ...vector.event, prevHash: previous });
    assert.equal(recomputed, vector.hash);
    assert.equal(Buffer.from(vector.preimageHex, 'hex').toString('hex'), `${previous}${Buffer.from(canonicalJson({ ...vector.event, prevHash: previous })).toString('hex')}`);
    previous = recomputed;
  }
});

test('freeze vectors reproduce the participant digest and rows hash', () => {
  const vector = readVector('freeze.json');
  const digest = participantDigest(Buffer.from(vector.rowNonce, 'hex'), vector.pseudonym, vector.rows);
  assert.equal(digest, vector.participantDigest);
  assert.equal(rowsHash([digest]), vector.rowsHash);
  assert.equal(Buffer.from(vector.preimageHex, 'hex').toString('hex').startsWith('646174616c7973742f73747564792f726f77732f763100'), true);
});

test('the A1 negative vector pins a changed byte and a wrong domain', () => {
  const vector = readVector('negative.json');
  const records = readVector('records.json');
  assert.notEqual(vector.changedCommitment, records.commitments.lock.commitment);
  assert.notEqual(vector.wrongDomainCommitment, records.commitments.lock.commitment);
});

test('audit hashes ignore persisted columns, actorRef, restrictedText and null apiKeyId', () => {
  const vector = readVector('audit-stored.json');
  assert.equal(auditEventHash(vector.prevHash, vector.event), vector.hash);
  const withoutNullKey = { ...vector.event };
  delete withoutNullKey.apiKeyId;
  assert.equal(auditEventHash(vector.prevHash, withoutNullKey), vector.hash);
});

test('the strict JSON parser rejects duplicate object keys', () => {
  assert.deepEqual(parseJsonStrict('{"a":[{"b":1},{"c":2}]}'), { a: [{ b: 1 }, { c: 2 }] });
  assert.throws(() => parseJsonStrict('{"a":1,"a":2}'), /duplicate JSON key/);
  assert.throws(() => parseJsonStrict('{"a":{"b":1,"b":2}}'), /duplicate JSON key/);
  assert.throws(() => parseJsonStrict('[1,{"a":1,"a":2}]'), /duplicate JSON key/);
});
