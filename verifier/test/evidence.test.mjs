import assert from 'node:assert/strict';
import { test } from 'node:test';
import { participantDigest, rowsHash, sha256Hex, studyCommitment } from '../lib/hash.mjs';
import { canonicalJson } from '../lib/jcs.mjs';
import { withinPersonEstimate } from '../lib/estimators.mjs';
import { verifyEvidence } from '../lib/verify.mjs';
import { attestationsFrom, deepClone, failures, mockClient, readEvidence, readVector, statuses } from '../testing.mjs';

function refreshReport(evidence, index = 1) {
  evidence.reports[index].receipt.commitment = studyCommitment('report', evidence.reports[index].record);
}

const ALL = ['commitments', 'onchain', 'links', 'freeze', 'allocation', 'estimate'];
const PASS_ALL = Object.fromEntries(ALL.map(check => [check, 'PASS']));

test('positive evidence passes all six checks against a mocked RPC', async () => {
  const evidence = readEvidence();
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results), []);
  assert.deepEqual(statuses(results), PASS_ALL);
  const estimate = results.find(result => result.check === 'estimate');
  assert.match(estimate.detail, /^estimate /);
});

test('--offline skips only the on-chain check', async () => {
  const evidence = readEvidence();
  const results = await verifyEvidence(evidence, { offline: true });
  assert.deepEqual(statuses(results), { ...PASS_ALL, onchain: 'SKIP' });
  assert.equal(results.find(result => result.check === 'onchain').reason, '--offline');
});

test('the RPC chain id must match the evidence', async () => {
  const evidence = readEvidence();
  const results = await verifyEvidence(evidence, { client: mockClient(evidence, { chainId: 8453 }) });
  assert.equal(statuses(results).onchain, 'FAIL');
  assert.match(results.find(result => result.check === 'onchain').reason, /RPC reports chain id 8453/);
  assert.deepEqual(failures(results).map(result => result.check), ['onchain']);
});

test('an unsupported chain id fails the on-chain check', async () => {
  const evidence = deepClone(readEvidence());
  evidence.lock.receipt.chainId = 1;
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.equal(statuses(results).onchain, 'FAIL');
  assert.match(results.find(result => result.check === 'onchain').reason, /Unsupported chain id 1/);
  assert.deepEqual(failures(results).map(result => result.check), ['onchain']);
});

const manifest = readVector('negative-cases.json');
const CASES = manifest.cases.map(item => ({ file: item.file, target: item.targets, status: item.status }));

for (const { file, target, status } of CASES) {
  test(`negative vector ${file} has exactly its target status`, async () => {
    const evidence = readVector(file);
    const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
    const expected = status ?? 'FAIL';
    assert.equal(statuses(results)[target], expected, `${target} should be ${expected}`);
    if (expected === 'FAIL') {
      assert.deepEqual(failures(results).map(result => result.check), [target]);
    } else {
      assert.deepEqual(failures(results), []);
    }
    for (const result of results) {
      if (result.check !== target) assert.equal(result.status, 'PASS', `${result.check} should still pass`);
    }
  });
}

test('a withdrawn-after-report participant makes the estimate PARTIAL', async () => {
  const evidence = deepClone(readEvidence());
  const participant = evidence.freeze.participants[5];
  delete participant.rows;
  delete participant.rowNonce;
  participant.withdrawnAfterReport = true;
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results), []);
  const estimate = results.find(result => result.check === 'estimate');
  assert.equal(estimate.status, 'PARTIAL');
  assert.match(estimate.detail, /withdrew after the report/);
  assert.match(estimate.detail, /reported estimate/);
  assert.match(estimate.detail, /recomputed on the remaining rows/);
});

test('a withdrawn participant keeps its digest in rowsHash', async () => {
  const evidence = deepClone(readEvidence());
  const participant = evidence.freeze.participants[0];
  delete participant.rows;
  delete participant.rowNonce;
  participant.withdrawnAfterReport = true;
  const results = await verifyEvidence(evidence, { offline: true });
  assert.equal(statuses(results).freeze, 'PASS');
});

test('evidence with the wrong format is refused', async () => {
  const evidence = deepClone(readEvidence());
  evidence.format = 'datalyst.study-evidence.v1';
  await assert.rejects(() => verifyEvidence(evidence, { offline: true }), /datalyst\.study-evidence\.v2/);
});

test('a revoked attestation fails only the on-chain check', async () => {
  const evidence = readEvidence();
  const attestations = attestationsFrom(evidence);
  attestations.get(evidence.reports[1].receipt.uid.toLowerCase()).revocationTime = 1n;
  const results = await verifyEvidence(evidence, { client: mockClient(evidence, { attestations }) });
  assert.deepEqual(failures(results).map(result => result.check), ['onchain']);
  assert.match(results.find(result => result.check === 'onchain').reason, /revoked/);
});

test('on-chain data that differs from the commitment fails only the on-chain check', async () => {
  const evidence = readEvidence();
  const attestations = attestationsFrom(evidence);
  const current = attestations.get(evidence.reports[1].receipt.uid.toLowerCase());
  current.data = `0x${'00'.repeat(32)}`;
  const results = await verifyEvidence(evidence, { client: mockClient(evidence, { attestations }) });
  assert.deepEqual(failures(results).map(result => result.check), ['onchain']);
  assert.match(results.find(result => result.check === 'onchain').reason, /does not equal its commitment/);
});

test('duplicate enrolment indices fail the allocation check', async () => {
  const evidence = deepClone(readEvidence());
  evidence.freeze.participants[1].enrolmentIndex = evidence.freeze.participants[0].enrolmentIndex;
  evidence.allocation.assignments[1].enrolmentIndex = evidence.allocation.assignments[0].enrolmentIndex;
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['allocation']);
  assert.match(results.find(result => result.check === 'allocation').reason, /share enrolment index/);
});

test('an amendment changing a path outside the documentation allowlist fails the link check', async () => {
  const evidence = deepClone(readEvidence());
  evidence.amendments[0].record.changes[0].path = 'protocol.hypothesis';
  evidence.amendments[0].receipt.commitment = studyCommitment('amendment', evidence.amendments[0].record);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['links']);
  assert.match(results.find(result => result.check === 'links').reason, /allowlist/);
});

test('an amendment combining changes and signerRotation fails the link check', async () => {
  const evidence = deepClone(readEvidence());
  evidence.amendments[1].record.changes = [{ path: 'team.investigator', before: 'A', after: 'B', rationale: 'C' }];
  evidence.amendments[1].receipt.commitment = studyCommitment('amendment', evidence.amendments[1].record);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['links']);
  assert.match(results.find(result => result.check === 'links').reason, /not both or neither/);
});

test('a lock whose design disagrees with protocol.design fails the link check', async () => {
  const evidence = deepClone(readEvidence());
  evidence.lock.record.protocol.design = { type: 'parallel-two-arm' };
  evidence.lock.receipt.commitment = studyCommitment('lock', evidence.lock.record);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['links']);
  assert.match(results.find(result => result.check === 'links').reason, /design does not equal protocol\.design/);
});

test('a row beyond the study duration fails the allocation check', async () => {
  const evidence = deepClone(readEvidence());
  const participant = evidence.freeze.participants[0];
  participant.rows.push({ day: 14, condition: 'A', value: 5 });
  participant.digest = participantDigest(
    Buffer.from(participant.rowNonce, 'hex'),
    participant.pseudonym,
    participant.rows,
  );
  const hash = rowsHash(evidence.freeze.participants.map(item => item.digest));
  evidence.freeze.rowsHash = hash;
  evidence.freeze.rowCount += 1;
  const report = evidence.reports[1].record;
  report.freeze.rowsHash = hash;
  report.freeze.rowCount += 1;
  const recomputed = withinPersonEstimate(evidence.freeze.participants.map(item => ({ pseudonym: item.pseudonym, rows: item.rows })));
  report.primary = { estimate: recomputed.estimate, lower95: recomputed.lower95, upper95: recomputed.upper95 };
  refreshReport(evidence);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['allocation']);
  assert.match(results.find(result => result.check === 'allocation').reason, /outside the 14-day study/);
});

test('after a withdrawal, disclosed rows cannot exceed the committed row count', async () => {
  const evidence = deepClone(readEvidence());
  const participant = evidence.freeze.participants[5];
  delete participant.rows;
  delete participant.rowNonce;
  participant.withdrawnAfterReport = true;
  evidence.reports[1].record.freeze.rowCount = 1;
  refreshReport(evidence);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['freeze']);
  assert.match(results.find(result => result.check === 'freeze').reason, /still disclosed/);
});

test('a suppressed report is rejected when remaining participants reach minCellSize', async () => {
  const evidence = deepClone(readEvidence());
  const participant = evidence.freeze.participants[5];
  delete participant.rows;
  delete participant.rowNonce;
  participant.withdrawnAfterReport = true;
  evidence.reports[1].record.primary = 'suppressed';
  refreshReport(evidence);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['estimate']);
  assert.match(results.find(result => result.check === 'estimate').reason, /minCellSize/);
});

test('a participant flagged withdrawn cannot still disclose rows', async () => {
  const evidence = deepClone(readEvidence());
  evidence.freeze.participants[5].withdrawnAfterReport = true;
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['freeze']);
  assert.match(results.find(result => result.check === 'freeze').reason, /still discloses rows/);
});

test('a superseding report cannot roll back the amendment chain', async () => {
  const evidence = deepClone(readEvidence());
  const report = evidence.reports[1];
  report.record.amendmentUids = [];
  report.receipt.attester = `0x${'11'.repeat(20)}`;
  report.receipt.signer = `0x${'11'.repeat(20)}`;
  report.receipt.refUID = evidence.lock.receipt.uid;
  refreshReport(evidence);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['links']);
  assert.match(results.find(result => result.check === 'links').reason, /rolls back|carry forward/);
});

test('minCellSize below the protocol minimum fails the estimate check', async () => {
  const evidence = deepClone(readEvidence());
  evidence.lock.record.protocol.analysis.minCellSize = 0;
  evidence.lock.record.protocolHash = sha256Hex(canonicalJson(evidence.lock.record.protocol));
  evidence.lock.receipt.commitment = studyCommitment('lock', evidence.lock.record);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['estimate']);
  assert.match(results.find(result => result.check === 'estimate').reason, /at least 3/);
});

test('a lock protocolHash that does not reproduce fails the link check', async () => {
  const evidence = deepClone(readEvidence());
  evidence.lock.record.protocol.hypothesis = `${evidence.lock.record.protocol.hypothesis}.`;
  evidence.lock.receipt.commitment = studyCommitment('lock', evidence.lock.record);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['links']);
  assert.match(results.find(result => result.check === 'links').reason, /protocolHash/);
});

test('a stop record may suppress a small flow count it names in suppressedCells', async () => {
  const evidence = readVector('evidence-stop.json');
  const record = evidence.reports[0].record;
  record.flowCounts.enrolled = 'suppressed';
  record.suppressedCells = ['flowCounts.enrolled'];
  refreshReport(evidence, 0);
  let results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results), []);

  delete record.suppressedCells;
  refreshReport(evidence, 0);
  results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.match(results.find(result => result.check === 'estimate').reason, /without listing it in suppressedCells/);
});

test('a stop record verifies its own fields and skips freeze and estimate', async () => {
  const evidence = readVector('evidence-stop.json');
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results), []);
  const statusesByCheck = statuses(results);
  assert.equal(statusesByCheck.freeze, 'SKIP');
  assert.equal(statusesByCheck.estimate, 'SKIP');
  assert.match(results.find(result => result.check === 'freeze').reason, /stop record carries no freeze/);
  assert.match(results.find(result => result.check === 'estimate').reason, /stop record carries no freeze/);
});

function withPredecessor(evidence, attester) {
  const predecessorUid = `0x${'d1'.repeat(32)}`;
  const predecessorRecord = deepClone(evidence.lock.record);
  predecessorRecord.predecessor = null;
  const commitment = studyCommitment('lock', predecessorRecord);
  const policy = predecessorRecord.signerPolicy;
  evidence.lock.record.predecessor = { lockUid: predecessorUid, commitment };
  evidence.lock.receipt.commitment = studyCommitment('lock', evidence.lock.record);
  evidence.lock.receipt.refUID = predecessorUid;
  evidence.predecessors = [{
    record: predecessorRecord,
    receipt: {
      chainId: evidence.lock.receipt.chainId,
      easAddress: evidence.lock.receipt.easAddress,
      schemaUid: policy.lockSchemaUid,
      uid: predecessorUid,
      commitment,
      attester,
      signer: attester,
      refUID: `0x${'0'.repeat(64)}`,
      transactionHash: `0x${'cd'.repeat(32)}`,
      blockNumber: 50,
      blockHash: `0x${'ef'.repeat(32)}`,
    },
  }];
  return evidence;
}

test('an exported predecessor passes, including its signer and immutable fields', async () => {
  const evidence = withPredecessor(deepClone(readEvidence()), `0x${'11'.repeat(20)}`);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results), []);
});

test('a predecessor attested by another key fails the link check', async () => {
  const evidence = withPredecessor(deepClone(readEvidence()), `0x${'44'.repeat(20)}`);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['links']);
  assert.match(results.find(result => result.check === 'links').reason, /effective signer/);
});

test('a named predecessor without its record fails the link check', async () => {
  const evidence = deepClone(readEvidence());
  evidence.lock.record.predecessor = { lockUid: `0x${'d2'.repeat(32)}`, commitment: 'ab'.repeat(32) };
  evidence.lock.receipt.commitment = studyCommitment('lock', evidence.lock.record);
  evidence.lock.receipt.refUID = `0x${'d2'.repeat(32)}`;
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['links']);
  assert.match(results.find(result => result.check === 'links').reason, /predecessor record is not exported/);
});

test('the lock policy must pin the registered study schema UIDs', async () => {
  const evidence = deepClone(readEvidence());
  evidence.lock.record.signerPolicy.lockSchemaUid = `0x${'ff'.repeat(32)}`;
  evidence.lock.receipt.commitment = studyCommitment('lock', evidence.lock.record);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['onchain']);
  assert.match(results.find(result => result.check === 'onchain').reason, /registered study schema/);
});

test('the lock consent version must equal the protocol consent version', async () => {
  const evidence = deepClone(readEvidence());
  evidence.lock.record.consentVersion = '2';
  evidence.lock.receipt.commitment = studyCommitment('lock', evidence.lock.record);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['links']);
  assert.match(results.find(result => result.check === 'links').reason, /consentVersion/);
});

test('the lock consent hashes must reproduce from the consent text', async () => {
  const evidence = deepClone(readEvidence());
  evidence.lock.record.consentHashes.en = '00'.repeat(32);
  evidence.lock.receipt.commitment = studyCommitment('lock', evidence.lock.record);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['links']);
  assert.match(results.find(result => result.check === 'links').reason, /consentHashes\.en/);
});

test('a value outside the locked outcome range fails the freeze check', async () => {
  const evidence = deepClone(readEvidence());
  const participant = evidence.freeze.participants[0];
  participant.rows[0].value = 11;
  participant.digest = participantDigest(Buffer.from(participant.rowNonce, 'hex'), participant.pseudonym, participant.rows);
  const hash = rowsHash(evidence.freeze.participants.map(item => item.digest));
  evidence.freeze.rowsHash = hash;
  const report = evidence.reports[1].record;
  report.freeze.rowsHash = hash;
  const recomputed = withinPersonEstimate(evidence.freeze.participants.map(item => ({ pseudonym: item.pseudonym, rows: item.rows })));
  report.primary = { estimate: recomputed.estimate, lower95: recomputed.lower95, upper95: recomputed.upper95 };
  refreshReport(evidence);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['freeze']);
  assert.match(results.find(result => result.check === 'freeze').reason, /outside the locked outcome range/);
});

test('an unknown report outcome fails the estimate check', async () => {
  const evidence = deepClone(readEvidence());
  evidence.reports[1].record.outcome = 'published';
  refreshReport(evidence);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.ok(failures(results).some(result => result.check === 'estimate'));
  assert.match(results.find(result => result.check === 'estimate').reason, /only a reported record carries a primary estimate/);
});

test('an inconsistent flow count fails the estimate check', async () => {
  const evidence = deepClone(readEvidence());
  evidence.reports[1].record.flowCounts.withdrawn = 99;
  refreshReport(evidence);
  const results = await verifyEvidence(evidence, { client: mockClient(evidence) });
  assert.deepEqual(failures(results).map(result => result.check), ['estimate']);
  assert.match(results.find(result => result.check === 'estimate').reason, /exceeds enrolled/);
});

test('check 1 is SKIP when no receipt states a commitment', async () => {
  const evidence = deepClone(readEvidence());
  for (const entry of [evidence.lock, ...evidence.amendments, ...evidence.reports]) delete entry.receipt.commitment;
  const results = await verifyEvidence(evidence, { offline: true });
  assert.equal(statuses(results).commitments, 'SKIP');
  assert.match(results.find(result => result.check === 'commitments').reason, /no receipt states a commitment/);
});

test('a receipt refUID that differs from the chain fails the on-chain check', async () => {
  const evidence = deepClone(readEvidence());
  const attestations = attestationsFrom(evidence);
  evidence.amendments[0].receipt.refUID = `0x${'ee'.repeat(32)}`;
  const results = await verifyEvidence(evidence, { client: mockClient(evidence, { attestations }) });
  assert.deepEqual(failures(results).map(result => result.check), ['onchain']);
  assert.match(results.find(result => result.check === 'onchain').reason, /receipt refUID/);
});
