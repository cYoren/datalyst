import { createHash } from 'node:crypto';
import { canonicalJson } from './jcs.mjs';

const KINDS = ['lock', 'amendment', 'report'];
const HEX_32 = /^[0-9a-f]{64}$/;
const HEX_64 = /^0x[0-9a-f]{64}$/;

export const GENESIS_HASH = '0'.repeat(64);

export function isDigest(value) {
  return typeof value === 'string' && HEX_32.test(value);
}

export function isUid(value) {
  return typeof value === 'string' && HEX_64.test(value);
}

export function isAddress(value) {
  return typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value);
}

export function hexToBytes(hex, bytes = 32) {
  if (typeof hex !== 'string' || !new RegExp(`^[0-9a-fA-F]{${bytes * 2}}$`).test(hex)) {
    throw new Error(`Expected ${bytes} bytes of hex`);
  }
  return Buffer.from(hex, 'hex');
}

export function sha256Hex(...chunks) {
  const hash = createHash('sha256');
  for (const chunk of chunks) {
    hash.update(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk);
  }
  return hash.digest('hex');
}

export function studyCommitment(kind, record) {
  if (!KINDS.includes(kind)) throw new Error(`Unknown record kind: ${kind}`);
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('Record must be an object');
  return sha256Hex(`datalyst/study/${kind}/v1`, Buffer.from([0x00]), canonicalJson(record));
}

export function seedCommitment(seedBytes) {
  if (!(seedBytes instanceof Uint8Array) || seedBytes.length !== 32) throw new Error('Seed must be 32 bytes');
  return sha256Hex('datalyst/study/seed/v1', Buffer.from([0x00]), seedBytes);
}

export function participantDigest(rowNonce, pseudonym, rows) {
  if (!(rowNonce instanceof Uint8Array) || rowNonce.length !== 32) throw new Error('Row nonce must be 32 bytes');
  if (typeof pseudonym !== 'string') throw new Error('Pseudonym must be a string');
  return sha256Hex('datalyst/study/rows/v1', Buffer.from([0x00]), rowNonce, canonicalJson({ pseudonym, rows }));
}

export function rowsHash(digests) {
  for (const digest of digests) {
    if (!isDigest(digest)) throw new Error('Participant digests must be lowercase 32-byte hex');
  }
  return sha256Hex(canonicalJson([...digests].sort()));
}

/**
 * Audit hash: SHA-256(prevHash as 32 raw bytes || utf8(JCS(event without hash
 * and without actorRef))). The exported event carries prevHash, so the JCS
 * object includes it; the raw bytes are prepended separately.
 */
export function auditEventHash(prevHash, event) {
  const {
    hash: _ignoredHash, actorRef: _ignoredActor, id: _ignoredId, studyId: _ignoredStudy,
    createdAt: _ignoredCreatedAt, restrictedText: _ignoredText, ...rest
  } = event;
  void _ignoredHash; void _ignoredActor; void _ignoredId; void _ignoredStudy;
  void _ignoredCreatedAt; void _ignoredText;
  if (rest.apiKeyId === null) delete rest.apiKeyId;
  if (rest.prevHash !== undefined && rest.prevHash !== prevHash) throw new Error('Audit event prevHash does not match');
  return sha256Hex(hexToBytes(prevHash), canonicalJson({ ...rest, prevHash }));
}
