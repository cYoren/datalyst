// These vectors pin the implementation. A5's independent verifier re-derives them from the
// published design; a mismatch there is a finding, not a test update.
import { describe, expect, it } from 'vitest';
import { allocateParallel, allocateWithinPerson } from './allocation';

describe('v2 allocation', () => {
  const seed = Buffer.alloc(32, 3);

  it('reproduces the within-person worked vector, including a short final block', () => {
    expect(allocateWithinPerson(seed, 2, '2026-01-01', 6, 4)).toEqual([
      { date: '2026-01-01', condition: 'B' }, { date: '2026-01-02', condition: 'B' },
      { date: '2026-01-03', condition: 'A' }, { date: '2026-01-04', condition: 'A' },
      { date: '2026-01-05', condition: 'A' }, { date: '2026-01-06', condition: 'B' },
    ]);
  });

  it('keeps parallel blocks balanced and assigns a participant for the full study', () => {
    expect(Array.from({ length: 8 }, (_, index) => allocateParallel(seed, index))).toEqual(['B', 'B', 'A', 'A', 'B', 'A', 'A', 'B']);
  });
});
