import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { calculatePearsonCorrelation, calculateSpearmanCorrelation } from './correlations';
import { incompleteBeta, tTestPValue } from './pvalue';
import { doseSupplyUnits } from '@/lib/medication-supply';

const SEED = 20261208;

describe('stats property-based invariants', () => {
  it('tTestPValue is always in [0, 1], symmetric in t, and monotone decreasing in |t|', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 50, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0, max: 50, noNaN: true, noDefaultInfinity: true }),
        fc.integer({ min: 1, max: 500 }),
        (t1, t2, df) => {
          const p1 = tTestPValue(t1, df);
          const pNeg = tTestPValue(-t1, df);
          expect(Number.isFinite(p1)).toBe(true);
          expect(p1).toBeGreaterThanOrEqual(0);
          expect(p1).toBeLessThanOrEqual(1);
          expect(Math.abs(p1 - pNeg)).toBeLessThanOrEqual(1e-12);

          const lo = Math.min(t1, t2);
          const hi = Math.max(t1, t2);
          expect(tTestPValue(lo, df) + 1e-12).toBeGreaterThanOrEqual(tTestPValue(hi, df));
        },
      ),
      { seed: SEED, numRuns: 150 },
    );
  });

  it('incompleteBeta stays within [0, 1] and obeys symmetry I_x(a, b) = 1 - I_{1-x}(b, a)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0.01, max: 0.99, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0.5, max: 40, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0.5, max: 40, noNaN: true, noDefaultInfinity: true }),
        (x, a, b) => {
          const left = incompleteBeta(x, a, b);
          const right = 1 - incompleteBeta(1 - x, b, a);
          expect(left).toBeGreaterThanOrEqual(0);
          expect(left).toBeLessThanOrEqual(1);
          expect(Math.abs(left - right)).toBeLessThan(1e-6);
        },
      ),
      { seed: SEED, numRuns: 100 },
    );
  });

  it('Pearson and Spearman correlations stay bounded in [-1, 1], p in [0, 1], and symmetric in (x, y)', () => {
    const pairArb = fc
      .integer({ min: 3, max: 25 })
      .chain((n) =>
        fc.tuple(
          fc.array(fc.double({ min: -1000, max: 1000, noNaN: true, noDefaultInfinity: true }), { minLength: n, maxLength: n }),
          fc.array(fc.double({ min: -1000, max: 1000, noNaN: true, noDefaultInfinity: true }), { minLength: n, maxLength: n }),
        ),
      );

    fc.assert(
      fc.property(pairArb, ([x, y]) => {
        for (const fn of [calculatePearsonCorrelation, calculateSpearmanCorrelation]) {
          const rxy = fn(x, y);
          const ryx = fn(y, x);
          if (rxy === null) {
            expect(ryx).toBeNull();
            continue;
          }
          expect(ryx).not.toBeNull();
          expect(Number.isFinite(rxy.coefficient)).toBe(true);
          expect(Number.isFinite(rxy.pValue)).toBe(true);
          expect(rxy.coefficient).toBeGreaterThanOrEqual(-1);
          expect(rxy.coefficient).toBeLessThanOrEqual(1);
          expect(rxy.pValue).toBeGreaterThanOrEqual(0);
          expect(rxy.pValue).toBeLessThanOrEqual(1);
          expect(Math.abs(rxy.coefficient - ryx!.coefficient)).toBeLessThan(1e-9);
          expect(Math.abs(rxy.pValue - ryx!.pValue)).toBeLessThan(1e-9);
        }
      }),
      { seed: SEED, numRuns: 150 },
    );
  });

  it('perfect linear correlation yields |r| = 1 and pValue near 0 (regression)', () => {
    const exact = calculatePearsonCorrelation([0, 1, 2], [0, 1, 2]);
    const x = [1, 2, 3, 4, 5];
    const yPos = [2, 4, 6, 8, 10];
    const yNeg = [10, 8, 6, 4, 2];
    const pos = calculatePearsonCorrelation(x, yPos);
    const neg = calculatePearsonCorrelation(x, yNeg);
    expect(exact).not.toBeNull();
    expect(exact!.coefficient).toBe(1);
    expect(exact!.pValue).toBe(0);
    expect(pos).not.toBeNull();
    expect(pos!.coefficient).toBeCloseTo(1, 12);
    expect(pos!.pValue).toBeLessThan(1e-10);
    expect(neg).not.toBeNull();
    expect(neg!.coefficient).toBeCloseTo(-1, 12);
    expect(neg!.pValue).toBeLessThan(1e-10);
  });

  it('Spearman correlation returns null on constant series instead of partial object (regression)', () => {
    expect(calculateSpearmanCorrelation([5, 5, 5, 5], [1, 2, 3, 4])).toBeNull();
    expect(calculateSpearmanCorrelation([1, 2, 3, 4], [2, 2, 2, 2])).toBeNull();
  });

  it('doseSupplyUnits never returns a non-null value for non-taken doses or mismatched units', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('skipped', 'missed', 'pending', 'late'),
        fc.double({ min: 0.1, max: 100, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 0, max: 500, noNaN: true, noDefaultInfinity: true }),
        (status, amount, supplyQuantity) => {
          const res = doseSupplyUnits(
            { status, amount, unit: 'tablet' },
            { supplyQuantity, supplyUnit: 'tablet', dose: 1, doseUnit: 'tablet' },
          );
          expect(res).toBeNull();
        },
      ),
      { seed: SEED, numRuns: 50 },
    );
  });
});
