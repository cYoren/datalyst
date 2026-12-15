import { parallelCondition, withinSchedule } from './allocation.mjs';
import { chainConfig } from './chains.mjs';
import { createAttestationReader, STUDY_SCHEMA_UIDS } from './eas.mjs';
import { agrees, parallelEstimate, withinPersonEstimate } from './estimators.mjs';
import {
  auditEventHash, GENESIS_HASH, hexToBytes, isAddress, isDigest, isUid,
  participantDigest, rowsHash, seedCommitment, sha256Hex, studyCommitment,
} from './hash.mjs';
import { canonicalJson } from './jcs.mjs';

const ZERO_UID = `0x${'0'.repeat(64)}`;
const CHECK_IDS = ['commitments', 'onchain', 'links', 'freeze', 'allocation', 'estimate'];

const lower = value => (typeof value === 'string' ? value.toLowerCase() : value);
const sameAddress = (a, b) => isAddress(a) && isAddress(b) && lower(a) === lower(b);

const AMENDMENT_PATHS = new Set(['team.investigator', 'team.coordinator', 'team.participantContact', 'team.incidentContact']);
const AMENDMENT_KEYS = new Set(['format', 'nonce', 'lockUid', 'previousAmendmentUid', 'effectiveAt', 'changes', 'signerRotation']);
const CHANGE_KEYS = new Set(['path', 'before', 'after', 'rationale']);
const ROTATION_KEYS = new Set(['from', 'to']);

function exactKeys(value, allowed, what) {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new Error(`${what} has an uncommitted field ${key}`);
  }
}

function validateAmendment(record, where) {
  exactKeys(record, AMENDMENT_KEYS, where);
  if (!isUid(record.lockUid)) throw new Error(`${where} lockUid is malformed`);
  const previous = record.previousAmendmentUid ?? null;
  if (previous !== null && !isUid(previous)) throw new Error(`${where} previousAmendmentUid is malformed`);
  if (typeof record.effectiveAt !== 'string' || Number.isNaN(Date.parse(record.effectiveAt))) {
    throw new Error(`${where} effectiveAt is not an ISO date-time`);
  }
  const hasChanges = record.changes !== undefined;
  const hasRotation = record.signerRotation !== undefined;
  if (hasChanges === hasRotation) throw new Error(`${where} must carry either changes or signerRotation, not both or neither`);
  if (hasChanges) {
    const changes = asArray(record.changes, `${where}.changes`);
    if (changes.length === 0) throw new Error(`${where} changes is empty`);
    for (const change of changes) {
      asObject(change, `${where} change`);
      exactKeys(change, CHANGE_KEYS, `${where} change`);
      if (!AMENDMENT_PATHS.has(change.path)) throw new Error(`${where} changes a path outside the documentation allowlist: ${String(change.path)}`);
      for (const field of ['before', 'after', 'rationale']) {
        if (typeof change[field] !== 'string' || change[field].length === 0) throw new Error(`${where} change ${field} is missing`);
      }
    }
    return;
  }
  const rotation = asObject(record.signerRotation, `${where}.signerRotation`);
  exactKeys(rotation, ROTATION_KEYS, `${where}.signerRotation`);
  if (!isAddress(rotation.from) || !isAddress(rotation.to)) throw new Error(`${where} rotation addresses are malformed`);
  if (sameAddress(rotation.from, rotation.to)) throw new Error(`${where} rotates the signer to itself`);
}

function validateLockDesign(record, where) {
  const design = asObject(record.design, `${where}.design`);
  const protocol = asObject(record.protocol, `${where}.protocol`);
  const protocolDesign = asObject(protocol.design, `${where}.protocol.design`);
  if (canonicalJson(design) !== canonicalJson(protocolDesign)) {
    throw new Error(`${where} design does not equal protocol.design`);
  }
  if (design.type !== 'within-person-blocks' && design.type !== 'parallel-two-arm') {
    throw new Error(`${where} has an unknown design type ${String(design.type)}`);
  }
  if (!Number.isInteger(protocol.durationDays) || protocol.durationDays < 1) {
    throw new Error(`${where} protocol durationDays is not a positive integer`);
  }
  if (typeof record.protocolHash !== 'string' || sha256Hex(canonicalJson(protocol)) !== record.protocolHash) {
    throw new Error(`${where} protocolHash does not reproduce from the disclosed protocol`);
  }
  const consent = asObject(protocol.consent, `${where}.protocol.consent`);
  const texts = asObject(consent.texts, `${where}.protocol.consent.texts`);
  if (typeof texts.en !== 'string' || texts.en !== texts.en.normalize('NFC')) throw new Error(`${where} has no NFC English consent text`);
  if (record.consentVersion !== consent.version) throw new Error(`${where} consentVersion does not equal protocol.consent.version`);
  const hashes = asObject(record.consentHashes, `${where}.consentHashes`);
  for (const key of Object.keys(hashes)) {
    if (key !== 'en' && key !== 'pt-BR') throw new Error(`${where} consentHashes has an unexpected locale ${key}`);
  }
  if (hashes.en !== sha256Hex(texts.en)) throw new Error(`${where} consentHashes.en does not reproduce from the consent text`);
  if (texts['pt-BR'] === undefined) {
    if (hashes['pt-BR'] !== undefined) throw new Error(`${where} consentHashes.pt-BR has no consent text`);
  } else {
    if (texts['pt-BR'] !== texts['pt-BR'].normalize('NFC')) throw new Error(`${where} Portuguese consent text is not NFC`);
    if (hashes['pt-BR'] !== sha256Hex(texts['pt-BR'])) throw new Error(`${where} consentHashes.pt-BR does not reproduce from the consent text`);
  }
  if (!isDigest(record.participationDisclosureHash)) throw new Error(`${where} participationDisclosureHash is malformed`);
  return { design, protocol };
}

function asObject(value, what) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${what} is missing or not an object`);
  return value;
}

function asArray(value, what) {
  if (!Array.isArray(value)) throw new Error(`${what} is missing or not an array`);
  return value;
}

function entry(value, kind, where) {
  const holder = asObject(value, where);
  const record = holder.record === undefined ? holder : holder.record;
  const receipt = holder.receipt === undefined ? {} : asObject(holder.receipt, `${where}.receipt`);
  return { kind, record: asObject(record, `${where}.record`), receipt, where };
}

function records(evidence) {
  const root = asObject(evidence, 'evidence');
  return {
    lock: entry(root.lock, 'lock', 'lock'),
    amendments: (root.amendments === undefined ? [] : asArray(root.amendments, 'amendments'))
      .map((value, index) => entry(value, 'amendment', `amendment[${index}]`)),
    reports: (root.reports === undefined ? [] : asArray(root.reports, 'reports'))
      .map((value, index) => entry(value, 'report', `report[${index}]`)),
  };
}

function allEntries(evidence) {
  const { lock, amendments, reports } = records(evidence);
  return [lock, ...amendments, ...reports];
}

function currentReport(reports) {
  if (reports.length === 0) throw new Error('the export has no report records');
  const superseded = new Set();
  for (const report of reports) {
    const target = report.record.supersedes;
    if (target !== null && target !== undefined) superseded.add(lower(target));
  }
  const currents = reports.filter(report => !superseded.has(lower(report.receipt.uid)));
  if (currents.length !== 1) throw new Error(`expected exactly one current report, found ${currents.length}`);
  return currents[0];
}

function expectedParent(kind, record, lockUid) {
  if (kind === 'lock') {
    const predecessor = record.predecessor;
    return predecessor === null || predecessor === undefined ? ZERO_UID : predecessor.lockUid;
  }
  if (kind === 'amendment') return record.previousAmendmentUid ?? lockUid;
  const uids = Array.isArray(record.amendmentUids) ? record.amendmentUids : [];
  return uids.length === 0 ? lockUid : uids[uids.length - 1];
}

function schemaFromPolicy(policy, kind) {
  const field = { lock: 'lockSchemaUid', amendment: 'amendmentSchemaUid', report: 'reportSchemaUid' }[kind];
  return policy[field];
}

function assertAttestation({ attestation, item, expectedSigner, schemaUid, commitment, parentUid }) {
  const { receipt, where } = item;
  if (!attestation || typeof attestation !== 'object') throw new Error(`${where} has no attestation on chain`);
  if (lower(attestation.uid) !== lower(receipt.uid)) throw new Error(`${where} on-chain uid does not match the receipt`);
  if (lower(attestation.schema) !== lower(schemaUid)) throw new Error(`${where} on-chain schema does not match the study schema`);
  if (lower(attestation.attester) !== lower(expectedSigner)) {
    throw new Error(`${where} was attested by ${attestation.attester}, not the effective signer ${expectedSigner}`);
  }
  if (lower(attestation.data) !== lower(`0x${commitment}`)) throw new Error(`${where} on-chain data does not equal its commitment`);
  if (lower(attestation.refUID) !== lower(parentUid)) throw new Error(`${where} on-chain refUID does not match its parent record`);
  if (BigInt(attestation.revocationTime) !== 0n) throw new Error(`${where} is revoked on chain`);
  if (lower(attestation.recipient) !== lower(`0x${'0'.repeat(40)}`)) throw new Error(`${where} has a non-zero recipient on chain`);
  if (attestation.revocable !== false) throw new Error(`${where} is revocable on chain`);
  if (BigInt(attestation.expirationTime) !== 0n) throw new Error(`${where} has an expiration time on chain`);
  if (receipt.schemaUid !== undefined && lower(receipt.schemaUid) !== lower(schemaUid)) {
    throw new Error(`${where} receipt schema does not match the lock policy`);
  }
  if (receipt.refUID !== undefined && lower(receipt.refUID) !== lower(attestation.refUID)) {
    throw new Error(`${where} receipt refUID does not match the chain`);
  }
  if (receipt.attester !== undefined && lower(receipt.attester) !== lower(attestation.attester)) {
    throw new Error(`${where} receipt attester does not match the chain`);
  }
  if (receipt.signer !== undefined && lower(receipt.signer) !== lower(attestation.attester)) {
    throw new Error(`${where} receipt signer does not match the chain`);
  }
}

function checkCommitments(evidence) {
  const items = allEntries(evidence);
  const problems = [];
  let stated = 0;
  for (const item of items) {
    try {
      const { kind, record, receipt, where } = item;
      if (record.format !== `datalyst.study-${kind}.v1`) {
        throw new Error(`${where} format is ${String(record.format)}, expected datalyst.study-${kind}.v1`);
      }
      if (!isDigest(record.nonce)) throw new Error(`${where} nonce is not 32 bytes of lowercase hex`);
      const computed = studyCommitment(kind, record);
      if (receipt.commitment !== undefined) {
        stated += 1;
        if (!isDigest(receipt.commitment)) throw new Error(`${where} stated commitment is malformed`);
        if (computed !== receipt.commitment) {
          throw new Error(`${where} commitment ${computed} does not match the stated ${receipt.commitment}`);
        }
      }
    } catch (error) {
      problems.push(error.message);
    }
  }
  if (problems.length > 0) return { status: 'FAIL', reason: problems[0] };
  if (stated === 0) return { status: 'SKIP', reason: 'no receipt states a commitment' };
  return { status: 'PASS', detail: `${stated} of ${items.length} record(s) state a commitment and reproduce it` };
}

async function checkOnchain(evidence, options) {
  if (options.offline) return { status: 'SKIP', reason: '--offline' };
  const { lock, amendments, reports } = records(evidence);
  if (!isUid(lock.receipt.uid)) throw new Error('lock receipt uid is missing or not a 32-byte 0x value');
  const chainId = lock.receipt.chainId ?? lock.record.signerPolicy?.chainId;
  if (!Number.isInteger(chainId)) throw new Error('lock receipt does not name an integer chain id');
  const config = chainConfig(chainId);
  if (lock.receipt.easAddress !== undefined && !sameAddress(lock.receipt.easAddress, config.easAddress)) {
    throw new Error(`receipt EAS address ${lock.receipt.easAddress} is not ${config.name}'s EAS ${config.easAddress}`);
  }
  const policy = asObject(lock.record.signerPolicy, 'lock.signerPolicy');
  if (policy.chainId !== chainId) throw new Error(`lock signer policy is for chain ${policy.chainId}, receipt says ${chainId}`);
  if (!sameAddress(policy.easAddress, config.easAddress)) throw new Error(`lock signer policy EAS address is not ${config.name}'s EAS`);
  const schemaUids = {};
  for (const kind of ['lock', 'amendment', 'report']) {
    const uid = schemaFromPolicy(policy, kind);
    if (!isUid(uid)) throw new Error(`lock signer policy is missing the ${kind} schema uid`);
    if (lower(uid) !== lower(STUDY_SCHEMA_UIDS[kind])) {
      throw new Error(`lock signer policy ${kind} schema uid is not the registered study schema`);
    }
    schemaUids[kind] = uid;
  }

  const reader = options.reader;
  if (!reader) throw new Error('no RPC reader is configured');
  const read = async item => {
    if (!isUid(item.receipt.uid)) throw new Error(`${item.where} receipt uid is missing or malformed`);
    return reader.get({ chainId, easAddress: config.easAddress, uid: item.receipt.uid });
  };
  const commitmentOf = item => {
    if (item.receipt.commitment === undefined) return studyCommitment(item.kind, item.record);
    if (!isDigest(item.receipt.commitment)) throw new Error(`${item.where} stated commitment is malformed`);
    return item.receipt.commitment;
  };

  let count = 0;
  const pinned = policy.operatorAddress;
  if (!isAddress(pinned)) throw new Error('the lock signer policy does not pin the initial signer in operatorAddress');
  const lockAttestation = await read(lock);
  assertAttestation({
    attestation: lockAttestation,
    item: lock,
    expectedSigner: pinned,
    schemaUid: schemaUids.lock,
    commitment: commitmentOf(lock),
    parentUid: expectedParent('lock', lock.record, lock.receipt.uid),
  });
  count += 1;

  let signer = pinned;
  const effectiveAfter = [signer];
  for (const amendment of amendments) {
    const attestation = await read(amendment);
    assertAttestation({
      attestation,
      item: amendment,
      expectedSigner: signer,
      schemaUid: schemaUids.amendment,
      commitment: commitmentOf(amendment),
      parentUid: expectedParent('amendment', amendment.record, lock.receipt.uid),
    });
    count += 1;
    if (amendment.record.signerRotation !== undefined) {
      const rotation = asObject(amendment.record.signerRotation, `${amendment.where}.signerRotation`);
      if (!isAddress(rotation.from) || !isAddress(rotation.to)) throw new Error(`${amendment.where} rotation addresses are malformed`);
      if (!sameAddress(rotation.from, signer)) throw new Error(`${amendment.where} rotates from ${rotation.from}, not the effective signer ${signer}`);
      if (sameAddress(rotation.from, rotation.to)) throw new Error(`${amendment.where} rotates the signer to itself`);
      signer = rotation.to;
    }
    effectiveAfter.push(signer);
  }

  for (const report of reports) {
    const uids = asArray(report.record.amendmentUids, `${report.where}.amendmentUids`);
    let signerAtReport = effectiveAfter[0];
    if (uids.length > 0) {
      const last = lower(uids[uids.length - 1]);
      const position = amendments.findIndex(amendment => lower(amendment.receipt.uid) === last);
      if (position === -1) throw new Error(`${report.where} names an amendment that is not exported`);
      signerAtReport = effectiveAfter[position + 1];
    }
    const attestation = await read(report);
    assertAttestation({
      attestation,
      item: report,
      expectedSigner: signerAtReport,
      schemaUid: schemaUids.report,
      commitment: commitmentOf(report),
      parentUid: expectedParent('report', report.record, lock.receipt.uid),
    });
    count += 1;
  }

  return { status: 'PASS', detail: `${count} attestation(s) on ${config.name} (chain id ${chainId})` };
}

async function checkLinks(evidence, options) {
  const { lock, amendments, reports } = records(evidence);
  if (!isUid(lock.receipt.uid)) throw new Error('lock receipt uid is missing or malformed');
  validateLockDesign(lock.record, 'lock');
  const lockUid = lock.receipt.uid;

  const predecessor = lock.record.predecessor;
  if (predecessor !== null && predecessor !== undefined) {
    asObject(predecessor, 'lock.predecessor');
    if (!isUid(predecessor.lockUid)) throw new Error('lock predecessor uid is malformed');
    if (!isDigest(predecessor.commitment)) throw new Error('lock predecessor commitment is malformed');
    const candidates = Array.isArray(evidence.predecessors) ? evidence.predecessors : [];
    const candidate = candidates.find(item => {
      const holder = item?.receipt === undefined ? item : item?.record;
      const uid = item?.receipt?.uid ?? item?.uid;
      return holder && lower(uid) === lower(predecessor.lockUid);
    });
    if (!candidate) throw new Error('the predecessor record is not exported');
    const predecessorRecord = candidate.receipt === undefined ? candidate : asObject(candidate.record, 'predecessor.record');
    if (studyCommitment('lock', predecessorRecord) !== predecessor.commitment) {
      throw new Error('predecessor record does not reproduce the committed predecessor hash');
    }
    const predecessorPolicy = asObject(predecessorRecord.signerPolicy, 'predecessor.signerPolicy');
    if (!isAddress(predecessorPolicy.operatorAddress)) throw new Error('predecessor signer policy does not pin operatorAddress');
    if (!options.offline) {
      const predecessorReceipt = candidate.receipt === undefined ? {} : asObject(candidate.receipt, 'predecessor.receipt');
      const chainId = predecessorReceipt.chainId ?? lock.receipt.chainId ?? predecessorPolicy.chainId;
      const config = chainConfig(chainId);
      const attestation = await options.reader.get({ chainId, easAddress: config.easAddress, uid: predecessor.lockUid });
      assertAttestation({
        attestation,
        item: {
          receipt: { ...predecessorReceipt, uid: predecessor.lockUid, commitment: predecessor.commitment, schemaUid: predecessorPolicy.lockSchemaUid },
          where: 'predecessor',
        },
        expectedSigner: predecessorPolicy.operatorAddress,
        schemaUid: predecessorPolicy.lockSchemaUid,
        commitment: predecessor.commitment,
        parentUid: expectedParent('lock', predecessorRecord, predecessor.lockUid),
      });
    }
  }

  const amendmentUids = [];
  for (let index = 0; index < amendments.length; index += 1) {
    const amendment = amendments[index];
    validateAmendment(amendment.record, amendment.where);
    if (!isUid(amendment.receipt.uid)) throw new Error(`${amendment.where} receipt uid is missing or malformed`);
    const uid = amendment.receipt.uid;
    if (amendmentUids.some(existing => lower(existing) === lower(uid))) throw new Error(`${amendment.where} repeats an amendment uid`);
    amendmentUids.push(uid);
    if (lower(amendment.record.lockUid) !== lower(lockUid)) throw new Error(`${amendment.where} names a different lock`);
    const expectedPrevious = index === 0 ? null : amendmentUids[index - 1];
    const previous = amendment.record.previousAmendmentUid ?? null;
    if (expectedPrevious === null ? previous !== null : lower(previous) !== lower(expectedPrevious)) {
      throw new Error(`${amendment.where} previousAmendmentUid does not link to the previous amendment`);
    }
  }

  if (reports.length === 0) throw new Error('the export has no report records');
  const reportUids = new Set(reports.map(report => lower(report.receipt.uid)));
  if (reportUids.size !== reports.length) throw new Error('two reports share a uid');

  for (const report of reports) {
    if (!isUid(report.receipt.uid)) throw new Error(`${report.where} receipt uid is missing or malformed`);
    if (lower(report.record.lockUid) !== lower(lockUid)) throw new Error(`${report.where} names a different lock`);
    const inEffect = asArray(report.record.amendmentUids, `${report.where}.amendmentUids`);
    if (inEffect.length > amendmentUids.length) throw new Error(`${report.where} names amendments that are not exported`);
    for (let index = 0; index < inEffect.length; index += 1) {
      if (lower(inEffect[index]) !== lower(amendmentUids[index])) {
        throw new Error(`${report.where} does not name the amendment chain in order`);
      }
    }
    const supersedes = report.record.supersedes;
    if (supersedes !== null && supersedes !== undefined) {
      if (!isUid(supersedes)) throw new Error(`${report.where} supersedes is malformed`);
      if (lower(supersedes) === lower(report.receipt.uid)) throw new Error(`${report.where} supersedes itself`);
      if (!reportUids.has(lower(supersedes))) throw new Error(`${report.where} supersedes a report that is not in the export`);
      const older = reports.find(item => lower(item.receipt.uid) === lower(supersedes));
      const olderAmendments = asArray(older?.record.amendmentUids, `${report.where} superseded report amendmentUids`);
      if (olderAmendments.length > inEffect.length) throw new Error(`${report.where} rolls back the amendment chain it supersedes`);
      for (let index = 0; index < olderAmendments.length; index += 1) {
        if (lower(olderAmendments[index]) !== lower(inEffect[index])) {
          throw new Error(`${report.where} does not carry forward the superseded report's amendments`);
        }
      }
    }
  }

  const byUid = new Map(reports.map(report => [lower(report.receipt.uid), report]));
  const superseded = new Set();
  for (const report of reports) {
    const target = report.record.supersedes;
    if (target !== null && target !== undefined) superseded.add(lower(target));
  }
  const currents = reports.filter(report => !superseded.has(lower(report.receipt.uid)));
  if (currents.length !== 1) throw new Error(`expected exactly one current report, found ${currents.length}`);

  const chain = [];
  const seen = new Set();
  let cursor = currents[0];
  while (cursor) {
    const key = lower(cursor.receipt.uid);
    if (seen.has(key)) throw new Error('the supersedes chain has a cycle');
    seen.add(key);
    chain.push(cursor);
    const next = cursor.record.supersedes;
    if (next === null || next === undefined) break;
    cursor = byUid.get(lower(next));
  }
  if (chain.length !== reports.length) throw new Error(`${reports.length - chain.length} report(s) are outside the supersedes chain`);

  return {
    status: 'PASS',
    detail: `${amendments.length} amendment(s) linked to the lock; ${reports.length} report(s) in a ${chain.length}-record supersedes chain`,
  };
}

function verifyAuditLog(evidence, head) {
  const events = asArray(
    evidence.audit?.events === undefined ? evidence.audit : evidence.audit.events,
    'audit events',
  );
  if (events.length === 0) throw new Error('the export has no audit events');
  let previous = GENESIS_HASH;
  for (let index = 0; index < events.length; index += 1) {
    const event = asObject(events[index], `audit event ${index + 1}`);
    if (event.seq !== index + 1) throw new Error(`audit event ${index + 1} has seq ${String(event.seq)}`);
    if (lower(event.prevHash) !== lower(previous)) throw new Error(`audit event ${event.seq} does not link to the event before it`);
    if (!isDigest(event.hash)) throw new Error(`audit event ${event.seq} has no hash`);
    const recomputed = auditEventHash(previous, event);
    if (recomputed !== event.hash) throw new Error(`audit event ${event.seq} hash does not reproduce (the log was altered)`);
    previous = recomputed;
  }
  if (head === undefined) return { events, head: null, following: 0 };
  const committed = asObject(head, 'auditHead');
  if (!Number.isInteger(committed.seq) || committed.seq < 1) throw new Error('audit head seq is malformed');
  if (!isDigest(committed.hash)) throw new Error('audit head hash is malformed');
  if (events.length < committed.seq) throw new Error(`the export has ${events.length} audit events, fewer than the committed head ${committed.seq}`);
  if (events[committed.seq - 1].hash !== committed.hash) throw new Error('audit event at the committed seq does not match the committed head');
  return { events, head: committed, following: events.length - committed.seq };
}

function validateStopRecord(evidence, record) {
  const flows = asObject(record.flowCounts, 'stop.flowCounts');
  const suppressed = record.suppressedCells === undefined ? [] : asArray(record.suppressedCells, 'stop.suppressedCells');
  for (const [key, value] of Object.entries(flows)) {
    const path = `flowCounts.${key}`;
    if (value === 'suppressed') {
      if (!suppressed.includes(path)) throw new Error(`stop record suppresses ${path} without listing it in suppressedCells`);
    } else if (!Number.isInteger(value) || value < 0) {
      throw new Error(`stop flow count ${key} is not a non-negative integer or suppressed`);
    } else if (suppressed.includes(path)) {
      throw new Error(`stop record lists ${path} as suppressed but carries a number`);
    }
  }
  if (typeof record.reason !== 'string' || record.reason.length === 0) throw new Error('stop record has no reason');
  if (record.auditHead !== undefined) verifyAuditLog(evidence, record.auditHead);
}

function checkFreeze(evidence) {
  const { lock, reports } = records(evidence);
  const report = currentReport(reports);
  if (report.record.outcome === 'stopped') return { status: 'SKIP', reason: 'stop record carries no freeze' };
  const outcome = asObject(lock.record.protocol?.outcome, 'protocol.outcome');
  if (typeof outcome.min !== 'number' || typeof outcome.max !== 'number' || !Number.isFinite(outcome.min) || !Number.isFinite(outcome.max) || outcome.min > outcome.max) {
    throw new Error('protocol outcome range is malformed');
  }
  const committed = asObject(report.record.freeze, 'report.freeze');
  const freeze = asObject(evidence.freeze, 'freeze');
  const participants = asArray(freeze.participants, 'freeze.participants');
  if (participants.length === 0) throw new Error('freeze has no participants');

  if (freeze.rowsHash !== undefined && freeze.rowsHash !== committed.rowsHash) {
    throw new Error('freeze rowsHash does not equal the report commitment');
  }
  if (freeze.cutoffDay !== undefined && freeze.cutoffDay !== committed.cutoffDay) {
    throw new Error('freeze cutoffDay does not equal the report commitment');
  }

  const digests = [];
  const pseudonyms = new Set();
  let disclosedRows = 0;
  let withdrawn = 0;
  for (const participant of participants) {
    asObject(participant, 'freeze participant');
    if (typeof participant.pseudonym !== 'string' || participant.pseudonym.length === 0) throw new Error('a freeze participant has no pseudonym');
    if (pseudonyms.has(participant.pseudonym)) throw new Error(`duplicate pseudonym ${participant.pseudonym} in the freeze`);
    pseudonyms.add(participant.pseudonym);
    if (!Number.isInteger(participant.enrolmentIndex) || participant.enrolmentIndex < 0) {
      throw new Error(`${participant.pseudonym} has no valid enrolment index`);
    }
    if (!isDigest(participant.digest)) throw new Error(`${participant.pseudonym} has no valid participant digest`);
    digests.push(participant.digest);

    const hasRows = participant.rows !== undefined;
    const hasNonce = participant.rowNonce !== undefined;
    if (hasRows !== hasNonce) throw new Error(`${participant.pseudonym} discloses rows without a nonce, or a nonce without rows`);
    if (hasRows && participant.withdrawnAfterReport === true) {
      throw new Error(`${participant.pseudonym} is marked withdrawn after the report but still discloses rows`);
    }
    if (!hasRows) {
      if (participant.withdrawnAfterReport !== true) {
        throw new Error(`${participant.pseudonym} has no rows and is not marked as withdrawn after the report`);
      }
      withdrawn += 1;
      continue;
    }
    if (!isDigest(participant.rowNonce)) throw new Error(`${participant.pseudonym} row nonce is malformed`);
    const rows = asArray(participant.rows, `${participant.pseudonym}.rows`);
    const days = new Set();
    for (const row of rows) {
      asObject(row, `${participant.pseudonym} row`);
      if (!Number.isInteger(row.day) || row.day < 0) throw new Error(`${participant.pseudonym} has a row without a valid day`);
      if (days.has(row.day)) throw new Error(`${participant.pseudonym} has two rows for day ${row.day}`);
      days.add(row.day);
      if (row.condition !== 'A' && row.condition !== 'B') throw new Error(`${participant.pseudonym} has a row without condition A or B`);
      if (typeof row.value !== 'number' || !Number.isFinite(row.value)) throw new Error(`${participant.pseudonym} has a row without a finite value`);
      if (row.value < outcome.min || row.value > outcome.max) {
        throw new Error(`${participant.pseudonym} has a value outside the locked outcome range ${outcome.min}..${outcome.max}`);
      }
    }
    const computed = participantDigest(hexToBytes(participant.rowNonce), participant.pseudonym, rows);
    if (computed !== participant.digest) throw new Error(`${participant.pseudonym} digest does not reproduce from its rows and nonce`);
    disclosedRows += rows.length;
  }

  const computedRowsHash = rowsHash(digests);
  if (computedRowsHash !== committed.rowsHash) throw new Error('rowsHash does not reproduce from the participant digests');
  if (!Number.isInteger(committed.rowCount) || committed.rowCount < 0) throw new Error('report rowCount is malformed');
  if (withdrawn === 0) {
    if (committed.rowCount !== disclosedRows) {
      throw new Error(`report commits to ${committed.rowCount} rows but ${disclosedRows} are disclosed`);
    }
  } else if (disclosedRows > committed.rowCount) {
    throw new Error(`report commits to ${committed.rowCount} rows but ${disclosedRows} are still disclosed`);
  }

  const { head, following } = verifyAuditLog(evidence, report.record.auditHead);

  return {
    status: 'PASS',
    detail: `${participants.length} participant(s), ${disclosedRows} disclosed row(s), ${withdrawn} withdrawn after the report; audit head seq ${head.seq}, ${following} event(s) after the commitment`,
  };
}

function checkAllocation(evidence) {
  const { lock, reports } = records(evidence);
  const allocation = asObject(evidence.allocation, 'allocation');
  const seed = hexToBytes(allocation.seed);
  if (lock.record.seedCommitment !== seedCommitment(seed)) throw new Error('the revealed seed does not match seedCommitment in the lock');
  if (currentReport(reports).record.outcome === 'stopped') {
    return { status: 'PASS', detail: 'seed matches seedCommitment; stop record has no assignments' };
  }

  const design = asObject(lock.record.design, 'lock.design');
  const protocol = asObject(lock.record.protocol, 'lock.protocol');
  if (!Number.isInteger(protocol.durationDays) || protocol.durationDays < 1) throw new Error('protocol durationDays is not a positive integer');
  const participants = asArray(evidence.freeze?.participants, 'freeze.participants');
  const claims = allocation.assignments === undefined
    ? undefined
    : asArray(allocation.assignments, 'allocation.assignments');
  if (design.type !== 'within-person-blocks' && design.type !== 'parallel-two-arm') {
    throw new Error(`unknown design type ${String(design.type)}`);
  }
  const claimsByPseudonym = new Map();
  if (claims) {
    for (const claim of claims) {
      asObject(claim, 'allocation assignment');
      if (typeof claim.pseudonym !== 'string') throw new Error('an allocation assignment has no pseudonym');
      if (claimsByPseudonym.has(claim.pseudonym)) throw new Error(`duplicate allocation assignment for ${claim.pseudonym}`);
      claimsByPseudonym.set(claim.pseudonym, claim);
    }
  }

  let checked = 0;
  const seenIndices = new Set();
  for (const participant of participants) {
    const index = participant.enrolmentIndex;
    if (seenIndices.has(index)) throw new Error(`two participants share enrolment index ${index}`);
    seenIndices.add(index);
    if (Array.isArray(participant.rows)) {
      for (const row of participant.rows) {
        if (Number.isInteger(row?.day) && row.day >= protocol.durationDays) {
          throw new Error(`${participant.pseudonym} has a row on day ${row.day}, outside the ${protocol.durationDays}-day study`);
        }
      }
    }
    const expected = design.type === 'within-person-blocks'
      ? withinSchedule(seed, index, protocol.durationDays, design.blockSize)
      : null;
    const expectedParallel = design.type === 'parallel-two-arm' ? parallelCondition(seed, index) : null;

    const claim = claimsByPseudonym.get(participant.pseudonym);
    if (claims && !claim) throw new Error(`no allocation assignment is disclosed for ${participant.pseudonym}`);
    if (claim && claim.enrolmentIndex !== index) throw new Error(`${participant.pseudonym} assignment uses a different enrolment index`);

    if (expected) {
      if (claim) {
        const days = asArray(claim.days, `${participant.pseudonym}.assignment.days`);
        if (days.length !== expected.length) throw new Error(`${participant.pseudonym} assignment has ${days.length} days, expected ${expected.length}`);
        for (let day = 0; day < expected.length; day += 1) {
          if (days[day]?.day !== day || days[day]?.condition !== expected[day].condition) {
            throw new Error(`${participant.pseudonym} assignment differs from the seed for day ${day}`);
          }
        }
      }
      if (Array.isArray(participant.rows)) {
        const byDay = new Map(expected.map(item => [item.day, item.condition]));
        for (const row of participant.rows) {
          if (byDay.get(row.day) !== row.condition) throw new Error(`${participant.pseudonym} row on day ${row.day} has a condition the seed does not give`);
        }
      }
    } else {
      if (claim && claim.condition !== expectedParallel) throw new Error(`${participant.pseudonym} condition differs from the seed`);
      if (Array.isArray(participant.rows)) {
        for (const row of participant.rows) {
          if (row.condition !== expectedParallel) throw new Error(`${participant.pseudonym} row condition differs from the seed`);
        }
      }
    }
    checked += 1;
  }

  return { status: 'PASS', detail: `${checked} assignment(s) recomputed from the seed; seed matches seedCommitment` };
}

function validateFlowCounts(record) {
  const flows = asObject(record.flowCounts, 'report.flowCounts');
  const suppressed = asArray(record.suppressedCells, 'report.suppressedCells');
  const keys = ['enrolled', 'withdrawn', 'completed', 'analysed'];
  for (const key of Object.keys(flows)) {
    if (!keys.includes(key)) throw new Error(`report has an unknown flow count ${key}`);
  }
  for (const key of keys) {
    if (flows[key] === undefined) throw new Error(`report is missing flow count ${key}`);
    const path = `flowCounts.${key}`;
    if (flows[key] === 'suppressed') {
      if (!suppressed.includes(path)) throw new Error(`report suppresses ${path} without listing it in suppressedCells`);
    } else if (!Number.isInteger(flows[key]) || flows[key] < 0) {
      throw new Error(`report flow count ${key} is not a non-negative integer or suppressed`);
    } else if (suppressed.includes(path)) {
      throw new Error(`report lists ${path} as suppressed but carries a number`);
    }
  }
  for (const key of ['withdrawn', 'completed', 'analysed']) {
    if (typeof flows[key] === 'number' && typeof flows.enrolled === 'number' && flows[key] > flows.enrolled) {
      throw new Error(`report flow count ${key} exceeds enrolled`);
    }
  }
  if (typeof flows.withdrawn === 'number' && typeof flows.completed === 'number' && typeof flows.enrolled === 'number'
    && flows.withdrawn + flows.completed > flows.enrolled) {
    throw new Error('report withdrawn + completed exceeds enrolled');
  }
}

function reconcileFlowCounts(record, participants, computed, withdrawnCount) {
  const flows = record.flowCounts;
  const completed = participants.filter(participant =>
    participant.withdrawnAfterReport === true || (Array.isArray(participant.rows) && participant.rows.length > 0)).length;
  const expected = {
    enrolled: participants.length,
    completed,
    // A post-report withdrawal hides rows that were part of the reported analysis.
    analysed: (computed?.participants ?? 0) + withdrawnCount,
  };
  for (const key of ['enrolled', 'completed', 'analysed']) {
    if (flows[key] === 'suppressed') continue;
    if (flows[key] !== expected[key]) {
      throw new Error(`report flow count ${key} is ${flows[key]}, but the freeze gives ${expected[key]}`);
    }
  }
}

function checkEstimate(evidence) {
  const { lock, reports } = records(evidence);
  const report = currentReport(reports);
  const primary = report.record.primary;
  const design = asObject(lock.record.design, 'lock.design');
  const protocol = asObject(lock.record.protocol, 'lock.protocol');
  const analysis = asObject(protocol.analysis, 'protocol.analysis');
  if (report.record.outcome === 'stopped') {
    validateStopRecord(evidence, report.record);
    return { status: 'SKIP', reason: 'stop record carries no freeze' };
  }
  if (report.record.outcome !== 'reported') {
    throw new Error(`current record outcome is ${String(report.record.outcome)}; only a reported record carries a primary estimate`);
  }
  const participants = asArray(evidence.freeze?.participants, 'freeze.participants');

  const method = design.type === 'within-person-blocks'
    ? 'mean-difference-B-minus-A/DL-v1'
    : 'difference-in-means/Welch-v1';
  if (analysis.primary !== method) throw new Error(`the lock's primary method ${String(analysis.primary)} does not match the ${design.type} design`);
  const minCellSize = analysis.minCellSize;
  if (!Number.isInteger(minCellSize) || minCellSize < 3) throw new Error('protocol analysis.minCellSize is not an integer of at least 3');
  validateFlowCounts(report.record);

  const withdrawn = participants.filter(participant => !Array.isArray(participant.rows));
  let computed;

  if (design.type === 'within-person-blocks') {
    computed = withinPersonEstimate(participants
      .filter(participant => Array.isArray(participant.rows))
      .map(participant => ({ pseudonym: participant.pseudonym, rows: participant.rows })));
  } else {
    const claims = new Map();
    for (const claim of evidence.allocation?.assignments ?? []) {
      if (typeof claim?.pseudonym === 'string') claims.set(claim.pseudonym, claim.condition);
    }
    const input = [];
    for (const participant of participants) {
      if (!Array.isArray(participant.rows) || participant.rows.length === 0) continue;
      const condition = claims.get(participant.pseudonym) ?? participant.rows[0]?.condition;
      if (condition !== 'A' && condition !== 'B') throw new Error(`${participant.pseudonym} has no arm assignment`);
      input.push({
        pseudonym: participant.pseudonym,
        condition,
        values: [...participant.rows].sort((a, b) => a.day - b.day).map(row => row.value),
      });
    }
    computed = parallelEstimate(input);
  }

  reconcileFlowCounts(report.record, participants, computed, withdrawn.length);

  if (primary === 'suppressed') {
    if (computed && computed.participants >= minCellSize) {
      throw new Error(`the report suppressed an estimate over ${computed.participants} participants, at or above minCellSize ${minCellSize}`);
    }
    return { status: 'PASS', detail: 'primary estimate is suppressed; the disclosed rows stay below minCellSize' };
  }

  asObject(primary, 'report.primary');
  for (const field of ['estimate', 'lower95', 'upper95']) {
    if (typeof primary[field] !== 'number' || !Number.isFinite(primary[field])) {
      throw new Error(`reported primary ${field} is not a finite number`);
    }
  }
  if (withdrawn.length > 0) {
    const recomputed = computed ? `estimate ${computed.estimate}, 95% interval [${computed.lower95}, ${computed.upper95}]` : 'no pooled estimate';
    return {
      status: 'PARTIAL',
      detail: `reported estimate ${primary.estimate}, interval [${primary.lower95}, ${primary.upper95}]; recomputed on the remaining rows: ${recomputed}. ${withdrawn.length} participant(s) withdrew after the report`,
    };
  }
  if (!computed) throw new Error('no pooled estimate is possible from the disclosed rows');
  if (computed.participants < minCellSize) {
    throw new Error(`the estimate covers ${computed.participants} participants, below minCellSize ${minCellSize}`);
  }
  for (const field of ['estimate', 'lower95', 'upper95']) {
    if (!agrees(computed[field], primary[field])) {
      throw new Error(`${field} differs: reported ${primary[field]}, recomputed ${computed[field]}`);
    }
  }
  return {
    status: 'PASS',
    detail: `estimate ${computed.estimate}, 95% interval [${computed.lower95}, ${computed.upper95}] over ${computed.participants} participant(s)`,
  };
}

/**
 * Runs the six checks in the design's "Independent verifier" section.
 * Returns [{ check, status: 'PASS' | 'FAIL' | 'SKIP', reason?, detail? }].
 * One failing check never stops the others: a reviewer sees every result.
 */
export async function verifyEvidence(evidence, options = {}) {
  if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) throw new Error('evidence must be a JSON object');
  if (evidence.format !== 'datalyst.study-evidence.v2') {
    throw new Error('evidence format must be datalyst.study-evidence.v2');
  }
  const reader = options.offline
    ? undefined
    : options.reader ?? createAttestationReader({ rpcUrl: options.rpcUrl, client: options.client });
  const context = { ...options, reader };
  const results = [];

  const run = async (check, fn) => {
    try {
      const result = await fn();
      results.push({ check, status: result?.status ?? 'PASS', reason: result?.reason, detail: result?.detail });
    } catch (error) {
      results.push({ check, status: 'FAIL', reason: error instanceof Error ? error.message : String(error) });
    }
  };

  await run('commitments', async () => checkCommitments(evidence));
  await run('onchain', async () => checkOnchain(evidence, context));
  await run('links', async () => checkLinks(evidence, context));
  await run('freeze', async () => checkFreeze(evidence));
  await run('allocation', async () => checkAllocation(evidence));
  await run('estimate', async () => checkEstimate(evidence));
  return results;
}

export { CHECK_IDS, currentReport };
