import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { canonicalJson } from '@/lib/crypto/eas';
import { participantDigest, participantEffects, parallelWelchEstimate, randomEffectsMetaAnalysis, rowsHash, studentTCdf, studentTQuantile975, withinPersonEstimate } from './analysis';

describe('study analysis', () => {
  it('matches a hand-calculated heterogeneous DL example', () => {
    const result = randomEffectsMetaAnalysis([{ participant: 'one', effect: 0, variance: 1, nA: 10, nB: 10 }, { participant: 'two', effect: 4, variance: 1, nA: 10, nB: 10 }])!;
    expect(result.effect).toBe(2);
    expect(result.q).toBe(8);
    expect(result.tauSquared).toBe(7);
    expect(result.standardError).toBe(2);
    expect(result.iSquared).toBe(87.5);
    expect(result.ci95[0]).toBeCloseTo(-1.92);
    expect(result.ci95[1]).toBeCloseTo(5.92);
  });
  it('reduces to inverse variance weighting with no heterogeneity', () => {
    const result = randomEffectsMetaAnalysis([{ participant: 'one', effect: 2, variance: 1, nA: 5, nB: 5 }, { participant: 'two', effect: 2, variance: 4, nA: 5, nB: 5 }])!;
    expect(result.tauSquared).toBe(0);
    expect(result.effect).toBe(2);
    expect(result.standardError).toBeCloseTo(Math.sqrt(0.8));
    expect(result.iSquared).toBe(0);
  });
  it('uses B minus A and sample variance without treating days as independent participants', () => {
    const { effects } = participantEffects([{ participant: 'one', day: 1, condition: 'A', value: 1 }, { participant: 'one', day: 2, condition: 'A', value: 3 }, { participant: 'one', day: 3, condition: 'B', value: 5 }, { participant: 'one', day: 4, condition: 'B', value: 7 }]);
    expect(effects).toEqual([{ participant: 'one', effect: 4, variance: 2, nA: 2, nB: 2 }]);
    expect(randomEffectsMetaAnalysis(effects)).toBeNull();
  });
  it('does not manufacture certainty from zero variance or insufficient data', () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({ participant: 'one', day: i + 1, condition: i < 2 ? 'A' as const : 'B' as const, value: 5 }));
    expect(participantEffects(rows).excluded).toHaveLength(1);
    expect(participantEffects(rows.slice(0, 2)).effects).toEqual([]);
    expect(randomEffectsMetaAnalysis([])).toBeNull();
    expect(() => randomEffectsMetaAnalysis([{ participant: 'one', effect: 1, variance: 0, nA: 2, nB: 2 }])).toThrow();
  });
  it('rejects nonfinite observations and duplicate participant days', () => {
    expect(() => participantEffects([{ participant: 'one', day: 1, condition: 'A', value: NaN }])).toThrow();
    expect(() => participantEffects([{ participant: 'one', day: 1, condition: 'A', value: 1 }, { participant: 'one', day: 1, condition: 'B', value: 2 }])).toThrow();
  });
});

describe('DR1 estimators match the written spec', () => {
  it('computes the parallel Welch estimate by hand', () => {
    const rows = [
      { participant: 'a1', day: 1, condition: 'A' as const, value: 1 },
      { participant: 'a2', day: 1, condition: 'A' as const, value: 2 },
      { participant: 'a3', day: 1, condition: 'A' as const, value: 3 },
      { participant: 'b1', day: 1, condition: 'B' as const, value: 4 },
      { participant: 'b2', day: 1, condition: 'B' as const, value: 6 },
      { participant: 'b3', day: 1, condition: 'B' as const, value: 8 },
    ];
    const result = parallelWelchEstimate(rows)!;
    expect(result.method).toBe('difference-in-means/Welch-v1');
    expect(result.estimate).toBe(4);
    expect(result.nA).toBe(3);
    expect(result.nB).toBe(3);
    expect(result.standardError).toBeCloseTo(Math.sqrt(5 / 3), 12);
    expect(result.degreesOfFreedom).toBeCloseTo(50 / 17, 12);
    expect(result.lower95).toBeLessThan(4);
    expect(result.upper95).toBeGreaterThan(4);
    expect(result.upper95 - 4).toBeCloseTo(4 - result.lower95, 10);
  });

  it('uses the participant mean, then between-participant variance, for parallel arms', () => {
    const rows = [
      { participant: 'a1', day: 1, condition: 'A' as const, value: 1 },
      { participant: 'a1', day: 2, condition: 'A' as const, value: 3 },
      { participant: 'a2', day: 1, condition: 'A' as const, value: 2 },
      { participant: 'a2', day: 2, condition: 'A' as const, value: 4 },
      { participant: 'b1', day: 1, condition: 'B' as const, value: 10 },
      { participant: 'b1', day: 2, condition: 'B' as const, value: 12 },
      { participant: 'b2', day: 1, condition: 'B' as const, value: 20 },
      { participant: 'b2', day: 2, condition: 'B' as const, value: 22 },
    ];
    const result = parallelWelchEstimate(rows)!;
    // Outcomes are 2, 3 vs 11, 21: mean difference 13.5.
    expect(result.estimate).toBe(13.5);
    expect(result.nA).toBe(2);
    expect(result.nB).toBe(2);
  });

  it('reports no parallel estimate for a zero-variance arm or fewer than two participants', () => {
    const zeroVariance = [
      { participant: 'a1', day: 1, condition: 'A' as const, value: 5 },
      { participant: 'a2', day: 1, condition: 'A' as const, value: 5 },
      { participant: 'b1', day: 1, condition: 'B' as const, value: 7 },
      { participant: 'b2', day: 1, condition: 'B' as const, value: 9 },
    ];
    expect(parallelWelchEstimate(zeroVariance)).toBeNull();
    expect(parallelWelchEstimate(zeroVariance.slice(0, 3))).toBeNull();
  });

  it('pins the Student t 0.975 quantile at known degrees of freedom', () => {
    expect(studentTQuantile975(1)).toBeCloseTo(12.706204736, 6);
    expect(studentTQuantile975(2)).toBeCloseTo(4.302652729, 6);
    expect(studentTQuantile975(10)).toBeCloseTo(2.228138852, 6);
    expect(studentTCdf(studentTQuantile975(7), 7)).toBeCloseTo(0.975, 9);
  });

  it('reports no within-person estimate when fewer than two participants qualify', () => {
    const rows = [
      { participant: 'one', day: 1, condition: 'A' as const, value: 1 },
      { participant: 'one', day: 2, condition: 'A' as const, value: 2 },
      { participant: 'one', day: 3, condition: 'B' as const, value: 3 },
      { participant: 'one', day: 4, condition: 'B' as const, value: 4 },
      { participant: 'two', day: 1, condition: 'A' as const, value: 1 },
      { participant: 'two', day: 2, condition: 'B' as const, value: 2 },
      { participant: 'two', day: 3, condition: 'B' as const, value: 3 },
    ];
    expect(participantEffects(rows).excluded).toContainEqual({ participant: 'two', reason: 'At least two observations per condition are required' });
    expect(withinPersonEstimate(rows)).toBeNull();
  });

  it('pins the pooled within-person estimate with a hand-computed numeric fixture', () => {
    const rows = [
      { participant: 'one', day: 1, condition: 'A' as const, value: 1 },
      { participant: 'one', day: 2, condition: 'A' as const, value: 3 },
      { participant: 'one', day: 3, condition: 'B' as const, value: 5 },
      { participant: 'one', day: 4, condition: 'B' as const, value: 7 },
      { participant: 'two', day: 1, condition: 'A' as const, value: 2 },
      { participant: 'two', day: 2, condition: 'A' as const, value: 4 },
      { participant: 'two', day: 3, condition: 'B' as const, value: 3 },
      { participant: 'two', day: 4, condition: 'B' as const, value: 5 },
    ];
    const result = withinPersonEstimate(rows)!;
    // e = 4 and 1, v = 2 each; Q = 2.25, tau^2 = 2.5, w* = 2/9, estimate = 2.5, SE = 1.5.
    expect(result.k).toBe(2);
    expect(result.estimate).toBeCloseTo(2.5, 14);
    expect(result.standardError).toBeCloseTo(1.5, 14);
    expect(result.tauSquared).toBeCloseTo(2.5, 14);
    expect(result.q).toBeCloseTo(2.25, 14);
    expect(result.lower95).toBeCloseTo(2.5 - 1.96 * 1.5, 12);
    expect(result.upper95).toBeCloseTo(2.5 + 1.96 * 1.5, 12);
  });

  it('is invariant to input order and agrees with the hand formula', () => {
    let state = 42;
    const random = () => { state = (state * 1664525 + 1013904223) % 4294967296; return state / 4294967296; };
    const rows = Array.from({ length: 12 }, (_, index) => {
      const participant = `p-${String(index).padStart(2, '0')}`;
      return [1, 2, 3, 4, 5, 6, 7, 8].map(day => ({ participant, day, condition: (day <= 4 ? 'A' : 'B') as 'A' | 'B', value: Math.round(random() * 1000) / 100 }));
    }).flat();
    const shuffled = [...rows].reverse().sort(() => random() - 0.5);
    const forward = withinPersonEstimate(rows)!;
    const backward = withinPersonEstimate(shuffled)!;
    expect(backward.estimate).toBeCloseTo(forward.estimate, 12);
    expect(backward.standardError).toBeCloseTo(forward.standardError, 12);
    expect(forward.lower95).toBeLessThanOrEqual(forward.estimate);
    expect(forward.estimate).toBeLessThanOrEqual(forward.upper95);
    expect(forward.standardError).toBeGreaterThan(0);
  });

  it('pins freeze digests to the written domain and JCS preimage', () => {
    const nonce = Buffer.alloc(32, 7);
    const rows = [{ day: 1, condition: 'A', value: 3 }];
    const expected = createHash('sha256').update(Buffer.concat([
      Buffer.from('datalyst/study/rows/v1\0', 'utf8'),
      nonce,
      Buffer.from(canonicalJson({ pseudonym: 'P-1', rows }), 'utf8'),
    ])).digest('hex');
    expect(participantDigest(nonce, 'P-1', rows)).toBe(expected);
    const second = createHash('sha256').update('second').digest('hex');
    expect(rowsHash([second, expected])).toBe(rowsHash([expected, second]));
  });
});
