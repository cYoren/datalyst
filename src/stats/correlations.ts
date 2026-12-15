import * as ss from 'simple-statistics';
import { tTestPValue } from './pvalue';

export interface CorrelationResult {
    coefficient: number;
    pValue: number;
    n: number;
    method: 'pearson' | 'spearman';
}

/**
 * Calculates Pearson correlation coefficient and p-value
 * Used for continuous numeric variables
 */
export function calculatePearsonCorrelation(x: number[], y: number[]): CorrelationResult | null {
    if (x.length !== y.length || x.length < 3) return null;

    // Check if variables have variance (std dev > 0)
    const stdX = ss.standardDeviation(x);
    const stdY = ss.standardDeviation(y);

    if (stdX === 0 || stdY === 0) return null;

    const rawR = ss.sampleCorrelation(x, y);
    if (!Number.isFinite(rawR)) return null;
    const r = Math.max(-1, Math.min(1, rawR));
    const n = x.length;

    // A perfect linear correlation (|r| === 1) has zero residual variance, so t -> ±∞ and p = 0.
    // Guarding this avoids dividing by zero / negative floating-point drift in (1 - r^2),
    // which previously passed Infinity/NaN to tTestPValue and returned pValue = 1.
    const denomSq = 1 - r * r;
    const pValue = denomSq <= 0
        ? 0
        : calculatePValueFromT((r * Math.sqrt(n - 2)) / Math.sqrt(denomSq), n - 2);

    return {
        coefficient: r,
        pValue,
        n,
        method: 'pearson'
    };
}

/**
 * Calculates Spearman rank correlation
 * Used for ordinal data (scales) or non-linear relationships
 */
export function calculateSpearmanCorrelation(x: number[], y: number[]): CorrelationResult | null {
    if (x.length !== y.length || x.length < 3) return null;

    // Rank the data
    const rankX = rankData(x);
    const rankY = rankData(y);

    const pearson = calculatePearsonCorrelation(rankX, rankY);
    if (!pearson) return null;

    return {
        ...pearson,
        method: 'spearman'
    };
}

// Helper: Rank data for Spearman
function rankData(data: number[]): number[] {
    const sorted = [...data].sort((a, b) => a - b);
    return data.map(v => {
        // Handle ties by averaging ranks
        const firstIndex = sorted.indexOf(v);
        const lastIndex = sorted.lastIndexOf(v);
        return (firstIndex + lastIndex) / 2 + 1;
    });
}

function calculatePValueFromT(t: number, df: number): number {
    return tTestPValue(t, df);
}
