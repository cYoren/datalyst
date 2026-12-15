import { createHmac } from 'node:crypto';

/**
 * Allocation, reimplemented from the design's "Allocation" section.
 *
 * K(label) = HMAC-SHA256(key = seed, message = utf8(label)), compared as
 * 32-byte big-endian unsigned integers. Labels use decimal integers with no
 * padding. Ties are broken by the lower position index.
 */

function key(seed, label) {
  return createHmac('sha256', seed).update(label, 'utf8').digest();
}

function compareKeys(a, b) {
  const order = Buffer.compare(a.key, b.key);
  return order !== 0 ? order : a.position - b.position;
}

function orderedPositions(seed, labelFor, length) {
  const positions = Array.from({ length }, (_, position) => ({ position, key: key(seed, labelFor(position)) }));
  return positions.sort(compareKeys).map(item => item.position);
}

export function withinSchedule(seed, enrolmentIndex, durationDays, blockSize) {
  if (!(seed instanceof Uint8Array) || seed.length !== 32) throw new Error('Seed must be 32 bytes');
  if (!Number.isInteger(durationDays) || durationDays < 1) throw new Error('durationDays must be a positive integer');
  if (!Number.isInteger(blockSize) || blockSize < 2 || blockSize > 8 || blockSize % 2 !== 0) {
    throw new Error('blockSize must be an even integer from 2 to 8');
  }
  const schedule = [];
  for (let day = 0; day < durationDays; day += 1) {
    const block = Math.floor(day / blockSize);
    const position = day % blockSize;
    const length = Math.min(blockSize, durationDays - block * blockSize);
    const order = orderedPositions(seed, candidate => `within/v1/${enrolmentIndex}/${block}/${candidate}`, length);
    const condition = order.indexOf(position) < Math.floor(length / 2) ? 'A' : 'B';
    schedule.push({ day, condition });
  }
  return schedule;
}

export function parallelCondition(seed, enrolmentIndex) {
  if (!(seed instanceof Uint8Array) || seed.length !== 32) throw new Error('Seed must be 32 bytes');
  if (!Number.isInteger(enrolmentIndex) || enrolmentIndex < 0) throw new Error('enrolmentIndex must be a non-negative integer');
  const block = Math.floor(enrolmentIndex / 4);
  const position = enrolmentIndex % 4;
  const order = orderedPositions(seed, candidate => `parallel/v1/${block}/${candidate}`, 4);
  return order.indexOf(position) < 2 ? 'A' : 'B';
}
