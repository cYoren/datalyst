import { createHmac } from 'node:crypto';
import type { StudyProtocolV2 } from './protocol';

export type StudyCondition = 'A' | 'B';
export type Allocation = { date: string; condition: StudyCondition };

function seedBytes(seed: Uint8Array) {
  if (seed.length !== 32) throw new Error('Allocation seed must be 32 bytes');
  return Buffer.from(seed);
}

function key(seed: Uint8Array, label: string) {
  return createHmac('sha256', seedBytes(seed)).update(label, 'utf8').digest();
}

export function allocationSortKey(seed: Uint8Array, label: string) {
  return key(seed, label);
}

function orderedPositions(seed: Uint8Array, prefix: string, positions: number[]) {
  return [...positions].sort((left, right) => {
    const comparison = Buffer.compare(key(seed, `${prefix}/${left}`), key(seed, `${prefix}/${right}`));
    return comparison || left - right;
  });
}

/** Allocate the complete within-person schedule from the committed study seed. */
export function allocateWithinPerson(seed: Uint8Array, enrolmentIndex: number, startDate: string, durationDays: number, blockSize: number): Allocation[] {
  if (!Number.isInteger(enrolmentIndex) || enrolmentIndex < 0) throw new Error('Invalid enrolment index');
  if (!Number.isInteger(durationDays) || durationDays < 1) throw new Error('Invalid duration');
  if (!Number.isInteger(blockSize) || blockSize < 2 || blockSize > 8 || blockSize % 2 !== 0) throw new Error('Invalid block size');
  const result: Allocation[] = [];
  for (let block = 0; block * blockSize < durationDays; block++) {
    const length = Math.min(blockSize, durationDays - block * blockSize);
    const order = orderedPositions(seed, `within/v1/${enrolmentIndex}/${block}`, Array.from({ length }, (_, position) => position));
    const a = new Set(order.slice(0, Math.floor(length / 2)));
    for (let position = 0; position < length; position++) {
      const day = block * blockSize + position;
      const date = new Date(`${startDate}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + day);
      result.push({ date: date.toISOString().slice(0, 10), condition: a.has(position) ? 'A' : 'B' });
    }
  }
  return result;
}

/** Allocate one condition for a participant in a permuted block of four. */
export function allocateParallel(seed: Uint8Array, enrolmentIndex: number): StudyCondition {
  if (!Number.isInteger(enrolmentIndex) || enrolmentIndex < 0) throw new Error('Invalid enrolment index');
  const block = Math.floor(enrolmentIndex / 4);
  const position = enrolmentIndex % 4;
  const order = orderedPositions(seed, `parallel/v1/${block}`, [0, 1, 2, 3]);
  return order.slice(0, 2).includes(position) ? 'A' : 'B';
}

export function allocateV2(seed: Uint8Array, enrolmentIndex: number, protocol: StudyProtocolV2): Allocation[] {
  if (protocol.design.type === 'parallel-two-arm') {
    const condition = allocateParallel(seed, enrolmentIndex);
    return Array.from({ length: protocol.durationDays }, (_, day) => {
      const date = new Date(`${protocol.startDate}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + day);
      return { date: date.toISOString().slice(0, 10), condition };
    });
  }
  return allocateWithinPerson(seed, enrolmentIndex, protocol.startDate, protocol.durationDays, protocol.design.blockSize);
}

export function allocationCondition(seed: Uint8Array, enrolmentIndex: number, protocol: StudyProtocolV2) {
  return protocol.design.type === 'parallel-two-arm' ? allocateParallel(seed, enrolmentIndex) : allocateV2(seed, enrolmentIndex, protocol).map(item => item.condition);
}

export const allocateWithinPersonBlocks = allocateWithinPerson;
export const allocateParallelTwoArm = allocateParallel;
