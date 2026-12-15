/**
 * Generates the verifier's synthetic vectors and the positive/negative
 * evidence bundles.
 *
 * Records, commitments, participant digests, rowsHash and audit hashes come
 * from the merged Datalyst implementation in src/studies, so the vectors pin
 * agreement between two independent implementations. Allocation schedules and
 * the primary estimate are reimplemented here from docs/studies-design.md
 * (A3 and A4 were not merged when this package landed) and were cross-checked
 * against a separate Python implementation of the same sections.
 *
 * Run from the repository root:
 *   node scripts/generate-verifier-vectors.mts
 *
 * Nothing in verifier/ imports this file or src/.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

type ResolveContext = { parentURL?: string };
type ResolveResult = { url: string };
type NextResolve = (specifier: string, context: unknown) => ResolveResult;
type Hooks = {
  resolve(specifier: string, context: ResolveContext, nextResolve: NextResolve): ResolveResult;
};
type ModuleWithRegisterHooks = { registerHooks(hooks: Hooks): void };

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);

const { registerHooks } = (await import('node:module')) as unknown as ModuleWithRegisterHooks;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const base = join(root, 'src', specifier.slice(2));
      for (const candidate of [`${base}.ts`, join(base, 'index.ts')]) {
        if (existsSync(candidate)) return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.[cm]?[jt]sx?$/.test(specifier)) {
      if (context.parentURL?.startsWith('file:')) {
        const target = fileURLToPath(new URL(specifier, context.parentURL));
        for (const candidate of [`${target}.ts`, join(target, 'index.ts')]) {
          if (existsSync(candidate)) return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const records = await import('../src/studies/records.ts');
const allocation = await import('../src/studies/allocation.ts');
const fixtures = await import('../src/studies/record-fixture.ts');

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };
type Kind = 'lock' | 'amendment' | 'report';

const vectorDir = join(root, 'verifier', 'vectors');
const negativeDir = join(vectorDir, 'negative');
mkdirSync(negativeDir, { recursive: true });

const pad = (value: string) => `0x${value}`;
const uid = (byte: string) => pad(byte.repeat(32));
const address = (byte: string) => pad(byte.repeat(20));

function write(name: string, value: unknown) {
  writeFileSync(join(vectorDir, name), `${JSON.stringify(value, null, 2)}\n`);
}

function commitment(kind: Kind, record: JsonObject): string {
  return records.studyCommitment(kind, record as unknown as Parameters<typeof records.studyCommitment>[1]);
}

// ---------------------------------------------------------------------------
// Allocation, reimplemented from the design's "Allocation" section.
// ---------------------------------------------------------------------------

function allocationKey(seed: Buffer, label: string): Buffer {
  return createHmac('sha256', seed).update(label, 'utf8').digest();
}

function orderPositions(seed: Buffer, label: (position: number) => string, length: number): number[] {
  return Array.from({ length }, (_, position) => ({ position, key: allocationKey(seed, label(position)) }))
    .sort((a, b) => {
      const order = Buffer.compare(a.key, b.key);
      return order !== 0 ? order : a.position - b.position;
    })
    .map(item => item.position);
}

function withinSchedule(seed: Buffer, index: number, durationDays: number, blockSize: number): string {
  let schedule = '';
  for (let day = 0; day < durationDays; day += 1) {
    const block = Math.floor(day / blockSize);
    const position = day % blockSize;
    const length = Math.min(blockSize, durationDays - block * blockSize);
    const order = orderPositions(seed, candidate => `within/v1/${index}/${block}/${candidate}`, length);
    schedule += order.indexOf(position) < Math.floor(length / 2) ? 'A' : 'B';
  }
  return schedule;
}

function parallelCondition(seed: Buffer, index: number): 'A' | 'B' {
  const block = Math.floor(index / 4);
  const position = index % 4;
  const order = orderPositions(seed, candidate => `parallel/v1/${block}/${candidate}`, 4);
  return order.indexOf(position) < 2 ? 'A' : 'B';
}

const seed = Buffer.alloc(32, 3);
const parallelSeed = Buffer.alloc(32, 5);
const expectedWithin = ['AABBAABBABABAB', 'BABABAABABABAB', 'BBAAABABBBAAAB', 'BABAABABBBAAAB', 'BBAAABABBAABBA', 'ABBABABAABBABA'];
const expectedWithinShort = 'AABBAABBAB';
const expectedParallelSeed3 = 'BBAABAAB';
const expectedParallelSeed5 = 'BAABBBAA';

const schedules = expectedWithin.map((schedule, index) => {
  if (withinSchedule(seed, index, 14, 4) !== schedule) throw new Error(`within schedule ${index} changed`);
  return schedule;
});
if (withinSchedule(seed, 0, 10, 4) !== expectedWithinShort) throw new Error('short-block schedule changed');
if (Array.from({ length: 8 }, (_, index) => parallelCondition(seed, index)).join('') !== expectedParallelSeed3) throw new Error('parallel schedule changed');
if (Array.from({ length: 8 }, (_, index) => parallelCondition(parallelSeed, index)).join('') !== expectedParallelSeed5) throw new Error('parallel seed-5 schedule changed');

// verifier/vectors/allocation.json is produced by A3's
// scripts/generate-allocation-vectors.ts. Cross-check the merged allocator
// against the schedules that build this file's evidence and estimators.
for (let index = 0; index < expectedWithin.length; index += 1) {
  const merged = allocation.allocateWithinPerson(seed, index, '2026-01-01', 14, 4)
    .map(item => item.condition)
    .join('');
  if (merged !== schedules[index]) throw new Error(`A3 within schedule ${index} disagrees with the spec implementation`);
}
const mergedShort = allocation.allocateWithinPerson(seed, 0, '2026-01-01', 10, 4)
  .map(item => item.condition)
  .join('');
if (mergedShort !== expectedWithinShort) throw new Error('A3 short-block schedule disagrees with the spec implementation');
const mergedParallel = Array.from({ length: 8 }, (_, index) => allocation.allocateParallel(parallelSeed, index)).join('');
if (mergedParallel !== expectedParallelSeed5) throw new Error('A3 parallel schedule disagrees with the spec implementation');


// ---------------------------------------------------------------------------
// Estimator cases. Expected numbers were cross-checked against an independent
// Python implementation of the same spec section (t quantile included).
// ---------------------------------------------------------------------------

const primary = {
  estimate: 1.8780493645155512,
  lower95: 0.3260582697079626,
  upper95: 3.4300404593231395,
};

const participantRows = schedules.map((schedule, index) => {
  const pseudonym = `synthetic-0${index + 1}`;
  const rows = Array.from({ length: 14 }, (_, day) => {
    const condition = schedule[day];
    const value = ((index * 7 + day * 3) % 10) + (condition === 'B' ? 1 : 0);
    return { day, condition, value };
  });
  return { pseudonym, enrolmentIndex: index, schedule, rows };
});

write('estimators.json', {
  tolerance: 1e-9,
  cases: [
    {
      name: 'within-main',
      method: 'mean-difference-B-minus-A/DL-v1',
      participants: participantRows.map(({ pseudonym, rows }) => ({ pseudonym, rows })),
      expected: primary,
    },
    {
      name: 'within-exclusions',
      method: 'mean-difference-B-minus-A/DL-v1',
      participants: [
        { pseudonym: 'p1', rows: [{ day: 0, condition: 'A', value: 1 }, { day: 1, condition: 'A', value: 2 }, { day: 2, condition: 'B', value: 3 }, { day: 3, condition: 'B', value: 4 }] },
        { pseudonym: 'p2', rows: [{ day: 0, condition: 'A', value: 2 }, { day: 1, condition: 'A', value: 2 }, { day: 2, condition: 'B', value: 5 }, { day: 3, condition: 'B', value: 5 }] },
        { pseudonym: 'p3', rows: [{ day: 0, condition: 'A', value: 1 }, { day: 1, condition: 'B', value: 2 }, { day: 2, condition: 'B', value: 3 }] },
        { pseudonym: 'p4', rows: [{ day: 0, condition: 'A', value: 3 }, { day: 1, condition: 'A', value: 4 }, { day: 2, condition: 'A', value: 5 }, { day: 3, condition: 'B', value: 1 }, { day: 4, condition: 'B', value: 2 }, { day: 5, condition: 'B', value: 2 }] },
        { pseudonym: 'p5', rows: [{ day: 0, condition: 'A', value: 0 }, { day: 1, condition: 'A', value: 1 }, { day: 2, condition: 'B', value: 2 }, { day: 3, condition: 'B', value: 4 }] },
      ],
      expected: { estimate: 0.6619984395268363, lower95: -2.5607867205493973, upper95: 3.88478359960307 },
    },
    {
      name: 'within-tau-squared-zero',
      method: 'mean-difference-B-minus-A/DL-v1',
      participants: [
        { pseudonym: 'p1', rows: [{ day: 0, condition: 'A', value: 1 }, { day: 1, condition: 'A', value: 2 }, { day: 2, condition: 'B', value: 2 }, { day: 3, condition: 'B', value: 3 }] },
        { pseudonym: 'p2', rows: [{ day: 0, condition: 'A', value: 4 }, { day: 1, condition: 'A', value: 5 }, { day: 2, condition: 'B', value: 5 }, { day: 3, condition: 'B', value: 6 }] },
      ],
      expected: { estimate: 1, lower95: 0.020000000000000018, upper95: 1.98 },
    },
    {
      name: 'within-insufficient',
      method: 'mean-difference-B-minus-A/DL-v1',
      participants: [
        { pseudonym: 'p1', rows: [{ day: 0, condition: 'A', value: 1 }, { day: 1, condition: 'A', value: 2 }, { day: 2, condition: 'B', value: 3 }, { day: 3, condition: 'B', value: 4 }] },
      ],
      expected: null,
    },
    {
      name: 'parallel-main',
      method: 'difference-in-means/Welch-v1',
      participants: [
        { pseudonym: 'a1', condition: 'A', values: [1, 2] },
        { pseudonym: 'a2', condition: 'A', values: [2, 3] },
        { pseudonym: 'a3', condition: 'A', values: [1, 3] },
        { pseudonym: 'b1', condition: 'B', values: [4, 5] },
        { pseudonym: 'b2', condition: 'B', values: [5, 6] },
        { pseudonym: 'b3', condition: 'B', values: [6, 7] },
      ],
      expected: { estimate: 3.5, lower95: 1.422300248408749, upper95: 5.5776997515912505 },
    },
    {
      name: 'parallel-missing-participant',
      method: 'difference-in-means/Welch-v1',
      participants: [
        { pseudonym: 'a1', condition: 'A', values: [1, 2] },
        { pseudonym: 'a2', condition: 'A', values: [2, 3] },
        { pseudonym: 'a3', condition: 'A', values: [] },
        { pseudonym: 'b1', condition: 'B', values: [4, 5] },
        { pseudonym: 'b2', condition: 'B', values: [5, 6] },
      ],
      expected: { estimate: 3, lower95: -0.0424349222966498, upper95: 6.04243492229665 },
    },
    {
      name: 'parallel-fractional-df',
      method: 'difference-in-means/Welch-v1',
      participants: [
        { pseudonym: 'a1', condition: 'A', values: [1, 2] },
        { pseudonym: 'a2', condition: 'A', values: [2, 3] },
        { pseudonym: 'b1', condition: 'B', values: [4, 5] },
        { pseudonym: 'b2', condition: 'B', values: [5, 6] },
        { pseudonym: 'b3', condition: 'B', values: [6, 7] },
      ],
      expected: { estimate: 3.5, lower95: 1.0122662017946205, upper95: 5.9877337982053795 },
    },
    {
      name: 'parallel-zero-variance-arm',
      method: 'difference-in-means/Welch-v1',
      participants: [
        { pseudonym: 'a1', condition: 'A', values: [1, 2] },
        { pseudonym: 'a2', condition: 'A', values: [1, 2] },
        { pseudonym: 'b1', condition: 'B', values: [4, 5] },
        { pseudonym: 'b2', condition: 'B', values: [5, 6] },
      ],
      expected: null,
    },
  ],
});

// ---------------------------------------------------------------------------
// Records and the positive evidence bundle.
// ---------------------------------------------------------------------------

const signerOne = address('11');
const signerTwo = address('22');
const lockUid = uid('a1');
const amendmentUid = uid('a2');
const rotationUid = uid('a3');
const reportOneUid = uid('b1');
const reportTwoUid = uid('b2');

const lock = records.buildLockRecord({
  ...fixtures.lockFixture,
  signerPolicy: { ...fixtures.lockFixture.signerPolicy, operatorAddress: signerOne },
}, '01'.repeat(32)) as unknown as JsonObject;
const amendment = records.buildAmendmentRecord({
  lockUid,
  previousAmendmentUid: null,
  effectiveAt: '2099-01-01T00:00:00Z',
  changes: [{ path: 'team.coordinator', before: 'Before', after: 'After', rationale: 'Correction' }],
}, '02'.repeat(32)) as unknown as JsonObject;
const rotation = records.buildAmendmentRecord({
  lockUid,
  previousAmendmentUid: amendmentUid,
  effectiveAt: '2099-01-02T00:00:00Z',
  signerRotation: { from: signerOne, to: signerTwo },
}, '03'.repeat(32)) as unknown as JsonObject;

const digests: string[] = [];
const participants = participantRows.map(({ pseudonym, enrolmentIndex, schedule, rows }) => {
  const rowNonce = Buffer.alloc(32, 0x10 + enrolmentIndex).toString('hex');
  const digest = records.participantDigest(
    Buffer.from(rowNonce, 'hex'),
    pseudonym,
    rows as unknown as Parameters<typeof records.participantDigest>[2],
  );
  digests.push(digest);
  return {
    pseudonym,
    enrolmentIndex,
    digest,
    rowNonce,
    rows,
    schedule,
  };
});
const freezeRowsHash = records.rowsHash(digests);

const auditEvents: JsonObject[] = [];
let prevHash = '00'.repeat(32);
for (const type of ['LOCK_REQUESTED', 'LOCK_APPROVED', 'ENROLMENT_OPENED', 'ENROLLED', 'EXPORTED']) {
  const event: JsonObject = { seq: auditEvents.length + 1, type };
  const hash = records.auditEventHash(prevHash, event as unknown as Parameters<typeof records.auditEventHash>[1]);
  auditEvents.push({ ...event, prevHash, hash });
  prevHash = hash;
}

function report(supersedes: string | null, amendmentUids: string[], auditSeq: number, nonce: string): JsonObject {
  return records.buildReportRecord({
    lockUid,
    amendmentUids,
    supersedes,
    flowCounts: { enrolled: 6, withdrawn: 0, completed: 6, analysed: 6 },
    outcome: 'reported',
    analysisVersion: '1',
    codeHash: 'ab'.repeat(32),
    freeze: { cutoffDay: '2099-01-15', rowCount: 6 * 14, rowsHash: freezeRowsHash },
    auditHead: { seq: auditSeq, hash: auditEvents[auditSeq - 1].hash as string },
    missingness: { A: 0, B: 0 },
    deviations: {},
    exploratory: [],
    suppressedCells: [],
    limitations: 'Synthetic vector; no participant data.',
    primary,
  }, nonce) as unknown as JsonObject;
}

const reportOne = report(null, [amendmentUid], 2, '04'.repeat(32));
const reportTwo = report(reportOneUid, [amendmentUid, rotationUid], 3, '05'.repeat(32));

type ReceiptInput = {
  kind: Kind;
  record: JsonObject;
  uid: string;
  signer: string;
  parentUid: string;
  blockNumber: number;
};

function receipt({ kind, record, uid: attestationUid, signer, parentUid, blockNumber }: ReceiptInput): JsonObject {
  const policy = lock.signerPolicy as JsonObject;
  const schemaKey = kind === 'lock' ? 'lockSchemaUid' : kind === 'amendment' ? 'amendmentSchemaUid' : 'reportSchemaUid';
  return {
    chainId: policy.chainId as number,
    easAddress: policy.easAddress as string,
    schemaUid: policy[schemaKey] as string,
    uid: attestationUid,
    commitment: commitment(kind, record),
    attester: signer,
    signer,
    refUID: parentUid,
    transactionHash: pad('cd'.repeat(32)),
    blockNumber,
    blockHash: pad('ef'.repeat(32)),
  };
}

const zeroUid = pad('0'.repeat(64));
const evidence = {
  format: 'datalyst.study-evidence.v2',
  exportedAt: '2099-01-20T00:00:00Z',
  lock: {
    record: lock,
    receipt: receipt({ kind: 'lock', record: lock, uid: lockUid, signer: signerOne, parentUid: zeroUid, blockNumber: 100 }),
  },
  amendments: [
    {
      record: amendment,
      receipt: receipt({ kind: 'amendment', record: amendment, uid: amendmentUid, signer: signerOne, parentUid: lockUid, blockNumber: 101 }),
    },
    {
      record: rotation,
      receipt: receipt({ kind: 'amendment', record: rotation, uid: rotationUid, signer: signerOne, parentUid: amendmentUid, blockNumber: 102 }),
    },
  ],
  reports: [
    {
      record: reportOne,
      receipt: receipt({ kind: 'report', record: reportOne, uid: reportOneUid, signer: signerOne, parentUid: amendmentUid, blockNumber: 110 }),
    },
    {
      record: reportTwo,
      receipt: receipt({ kind: 'report', record: reportTwo, uid: reportTwoUid, signer: signerTwo, parentUid: rotationUid, blockNumber: 120 }),
    },
  ],
  freeze: {
    cutoffDay: '2099-01-15',
    rowCount: 6 * 14,
    rowsHash: freezeRowsHash,
    participants: participants.map(({ pseudonym, enrolmentIndex, digest, rowNonce, rows }) => ({
      pseudonym, enrolmentIndex, digest, rowNonce, rows,
    })),
  },
  allocation: {
    seed: seed.toString('hex'),
    assignments: participants.map(({ pseudonym, enrolmentIndex, schedule }) => ({
      pseudonym,
      enrolmentIndex,
      days: schedule.split('').map((condition, day) => ({ day, condition })),
    })),
  },
  audit: { events: auditEvents },
  codebook: {
    outcome: { name: 'Focus', unit: 'points', min: 0, max: 10 },
    conditions: { A: 'Rest', B: 'Walk' },
  },
};

write('evidence.json', evidence);

const stopUid = uid('b3');
const stop = records.buildStopRecord({
  lockUid,
  amendmentUids: [amendmentUid, rotationUid],
  supersedes: null,
  flowCounts: { enrolled: 6, completed: 6 },
  reason: 'other',
}, '06'.repeat(32)) as unknown as JsonObject;
write('evidence-stop.json', {
  format: 'datalyst.study-evidence.v2',
  exportedAt: '2099-01-20T00:00:00Z',
  lock: evidence.lock,
  amendments: evidence.amendments,
  reports: [{
    record: stop,
    receipt: receipt({ kind: 'report', record: stop, uid: stopUid, signer: signerTwo, parentUid: rotationUid, blockNumber: 130 }),
  }],
  allocation: { seed: seed.toString('hex') },
  audit: { events: auditEvents },
  codebook: evidence.codebook,
});

// A stored audit row hashed by Datalyst's implementation. The verifier must
// drop the persisted columns, actorRef and restrictedText, and treat a null
// apiKeyId as absent.
{
  const previous = '00'.repeat(32);
  const hashedEvent = {
    seq: 1,
    type: 'ENROLLED',
    actorRole: 'OWNER',
    actorKind: 'human',
    actorDigest: 'ab'.repeat(32),
    payload: { code: 'synthetic' },
    prevHash: previous,
  };
  const hash = records.auditEventHash(previous, hashedEvent as unknown as Parameters<typeof records.auditEventHash>[1]);
  write('audit-stored.json', {
    prevHash: previous,
    hash,
    event: {
      id: 'audit-1',
      studyId: 'study-1',
      createdAt: '2099-01-01T00:00:00Z',
      ...hashedEvent,
      apiKeyId: null,
      actorRef: 'user-1',
      restrictedText: 'restricted note',
      hash,
    },
  });
}

// ---------------------------------------------------------------------------
// Negative vectors. Each one is a coherent bundle except for the one change
// it targets, so only the intended check fails.
// ---------------------------------------------------------------------------

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function object(value: Json | undefined, what: string): JsonObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${what} is not an object`);
  return value;
}

function array(value: Json | undefined, what: string): Json[] {
  if (!Array.isArray(value)) throw new Error(`${what} is not an array`);
  return value;
}

function refresh(entryValue: Json, kind: Kind): void {
  const holder = object(entryValue, 'entry');
  const record = object(holder.record, 'record');
  object(holder.receipt, 'receipt').commitment = commitment(kind, record);
}

function setParent(entryValue: Json, kind: Kind): void {
  const holder = object(entryValue, 'entry');
  const receiptValue = object(holder.receipt, 'receipt');
  const record = object(holder.record, 'record');
  if (kind === 'amendment') receiptValue.refUID = (record.previousAmendmentUid as string | null) ?? lockUid;
  if (kind === 'report') {
    const uids = array(record.amendmentUids as Json, 'amendmentUids');
    receiptValue.refUID = uids.length === 0 ? lockUid : uids[uids.length - 1];
  }
}

const cases: Array<{ name: string; target: string; status?: 'FAIL' | 'PARTIAL'; evidence: unknown }> = [];

{
  const bundle = clone(evidence) as unknown as JsonObject;
  const record = object(object(bundle.lock, 'lock').record, 'lock.record');
  record.nonce = `${'01'.repeat(31)}02`;
  cases.push({ name: 'one-byte-changed', target: 'commitments', evidence: bundle });
}

{
  const bundle = clone(evidence) as unknown as JsonObject;
  const amendments = array(bundle.amendments as Json, 'amendments');
  object(object(amendments[1], 'rotation').receipt, 'rotation.receipt').attester = address('33');
  cases.push({ name: 'wrong-signer', target: 'onchain', evidence: bundle });
}

{
  const bundle = clone(evidence) as unknown as JsonObject;
  const reports = array(bundle.reports as Json, 'reports');
  const current = object(reports[1], 'report').record as JsonObject;
  current.lockUid = uid('ff');
  refresh(reports[1], 'report');
  setParent(reports[1], 'report');
  cases.push({ name: 'wrong-study', target: 'links', evidence: bundle });
}

{
  const bundle = clone(evidence) as unknown as JsonObject;
  const amendments = array(bundle.amendments as Json, 'amendments');
  object(object(amendments[1], 'rotation').record, 'rotation.record').previousAmendmentUid = uid('ee');
  refresh(amendments[1], 'amendment');
  setParent(amendments[1], 'amendment');
  cases.push({ name: 'broken-link', target: 'links', evidence: bundle });
}

{
  const bundle = clone(evidence) as unknown as JsonObject;
  const events = array(object(bundle.audit, 'audit').events as Json, 'audit.events');
  object(events[2], 'event').type = 'TAMPERED';
  cases.push({ name: 'tampered-audit-event', target: 'freeze', evidence: bundle });
}

{
  const bundle = clone(evidence) as unknown as JsonObject;
  const assignments = array(object(bundle.allocation, 'allocation').assignments as Json, 'assignments');
  const days = array(object(assignments[0], 'assignment').days as Json, 'assignment.days');
  const first = object(days[0], 'day');
  first.condition = first.condition === 'A' ? 'B' : 'A';
  cases.push({ name: 'altered-assignment', target: 'allocation', evidence: bundle });
}

{
  const bundle = clone(evidence) as unknown as JsonObject;
  const participants = array(object(bundle.freeze, 'freeze').participants as Json, 'freeze.participants');
  const participant = object(participants[5], 'participant');
  delete participant.rows;
  delete participant.rowNonce;
  participant.withdrawnAfterReport = true;
  cases.push({ name: 'withdrawn-after-report', target: 'estimate', status: 'PARTIAL', evidence: bundle });
}

{
  const bundle = clone(evidence) as unknown as JsonObject;
  const reports = array(bundle.reports as Json, 'reports');
  const current = object(reports[1], 'report').record as JsonObject;
  const flows = object(current.flowCounts, 'flowCounts');
  flows.enrolled = 98;
  refresh(reports[1], 'report');
  cases.push({ name: 'inflated-flow-counts', target: 'estimate', evidence: bundle });
}

for (const item of cases) {
  writeFileSync(join(negativeDir, `${item.name}.json`), `${JSON.stringify(item.evidence, null, 2)}\n`);
}

// A small manifest makes the intent of each negative vector explicit.
write('negative-cases.json', {
  format: 'datalyst.study-evidence.v2',
  base: 'evidence.json',
  cases: cases.map(item => ({ name: item.name, targets: item.target, status: item.status ?? 'FAIL', file: `negative/${item.name}.json` })),
});
