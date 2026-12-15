import { createHash } from 'node:crypto';
import { canonicalJson } from '@/lib/crypto/eas';

/**
 * Public study analysis contract (AGPL snapshot). Everything here is a pure function over frozen
 * rows: no database, no `server-only`, no `@cloud` import. The independent verifier reimplements
 * the same formulas from docs/studies-design.md, so field names, ordering and arithmetic below are
 * part of the spec rather than an implementation detail.
 */

export interface StudyRow { participant: string; day: number; condition: 'A' | 'B'; value: number }
export interface Effect { participant: string; effect: number; variance: number; nA: number; nB: number }

export type ExcludedParticipant = { participant: string; reason: string };

export interface WithinPersonEstimate {
  method: 'mean-difference-B-minus-A/DL-v1';
  k: number;
  estimate: number;
  standardError: number;
  lower95: number;
  upper95: number;
  tauSquared: number;
  q: number;
  iSquared: number;
}

export interface ParallelEstimate {
  method: 'difference-in-means/Welch-v1';
  k: number;
  nA: number;
  nB: number;
  estimate: number;
  standardError: number;
  lower95: number;
  upper95: number;
  degreesOfFreedom: number;
}

export const ANALYSIS_VERSION = 'datalyst-analysis-v1';
/** Latin-square constants of the estimators: the verifier pins the same string. */
const ANALYSIS_CODE_DESCRIPTOR = 'datalyst.study.estimators.v1:mean-difference-B-minus-A/DL-v1;difference-in-means/Welch-v1;z=1.96;df=student-t-975-lentz-1e-15-300';
export const ANALYSIS_CODE_HASH = createHash('sha256').update(ANALYSIS_CODE_DESCRIPTOR, 'utf8').digest('hex');

const ROWS_DOMAIN = 'datalyst/study/rows/v1';

/** Code-unit order, never locale collation: the verifier reproduces the same sum order. */
function compareText(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function mean(values: number[]) {
  let sum = 0;
  for (const value of values) sum += value;
  return sum / values.length;
}

function variance(values: number[]) {
  const average = mean(values);
  let sum = 0;
  for (const value of values) sum += (value - average) ** 2;
  return sum / (values.length - 1);
}

function assertFinite(value: number, label: string) {
  if (!Number.isFinite(value)) throw new Error(`Non-finite ${label}`);
}

function groupRows(rows: StudyRow[]) {
  const groups = new Map<string, StudyRow[]>();
  for (const row of rows) {
    assertFinite(row.value, 'outcome');
    groups.set(row.participant, [...(groups.get(row.participant) ?? []), row]);
  }
  for (const records of groups.values()) {
    if (new Set(records.map(row => row.day)).size !== records.length) throw new Error('Duplicate participant day');
    records.sort((left, right) => left.day - right.day);
  }
  return groups;
}

/** Each participant contributes one independent effect. Never pool repeated days as participants. */
export function participantEffects(rows: StudyRow[]) {
  const groups = groupRows(rows);
  const effects: Effect[] = [];
  const excluded: ExcludedParticipant[] = [];
  for (const participant of [...groups.keys()].sort(compareText)) {
    const records = groups.get(participant)!;
    const a = records.filter(row => row.condition === 'A').map(row => row.value);
    const b = records.filter(row => row.condition === 'B').map(row => row.value);
    if (a.length < 2 || b.length < 2) { excluded.push({ participant, reason: 'At least two observations per condition are required' }); continue; }
    const samplingVariance = variance(a) / a.length + variance(b) / b.length;
    if (!(samplingVariance > 0) || !Number.isFinite(samplingVariance)) { excluded.push({ participant, reason: 'Sampling variance must be finite and positive' }); continue; }
    effects.push({ participant, effect: mean(b) - mean(a), variance: samplingVariance, nA: a.length, nB: b.length });
  }
  return { effects, excluded };
}

/** DerSimonian–Laird method of moments with a normal approximate 95% interval. */
export function randomEffectsMetaAnalysis(effects: Effect[]) {
  if (effects.some(item => !Number.isFinite(item.effect) || !Number.isFinite(item.variance) || item.variance <= 0)) throw new Error('Invalid effect variance');
  if (effects.length < 2) return null;
  const ordered = [...effects].sort((left, right) => compareText(left.participant, right.participant));
  const weights = ordered.map(item => 1 / item.variance);
  let sumWeights = 0;
  for (const weight of weights) sumWeights += weight;
  let fixedNumerator = 0;
  for (let index = 0; index < ordered.length; index++) fixedNumerator += ordered[index].effect * weights[index];
  const fixed = fixedNumerator / sumWeights;
  let q = 0;
  for (let index = 0; index < ordered.length; index++) q += weights[index] * (ordered[index].effect - fixed) ** 2;
  const df = ordered.length - 1;
  let squaredWeights = 0;
  for (const weight of weights) squaredWeights += weight ** 2;
  const c = sumWeights - squaredWeights / sumWeights;
  const tauSquared = Math.max(0, (q - df) / c);
  const randomWeights = ordered.map(item => 1 / (item.variance + tauSquared));
  let randomSum = 0;
  for (const weight of randomWeights) randomSum += weight;
  let estimateNumerator = 0;
  for (let index = 0; index < ordered.length; index++) estimateNumerator += ordered[index].effect * randomWeights[index];
  const effect = estimateNumerator / randomSum;
  const standardError = Math.sqrt(1 / randomSum);
  return { method: 'DerSimonian-Laird', k: ordered.length, effect, standardError, ci95: [effect - 1.96 * standardError, effect + 1.96 * standardError], tauSquared, q, iSquared: q > 0 ? Math.max(0, (q - df) / q) * 100 : 0 };
}

const Z = 1.96;

/**
 * `mean-difference-B-minus-A/DL-v1`, exactly as the design writes it.
 * Returns `null` when fewer than two eligible participants remain: no pooled estimate.
 */
export function withinPersonEstimate(rows: StudyRow[]): WithinPersonEstimate | null {
  const { effects } = participantEffects(rows);
  if (effects.length < 2) return null;
  const weights = effects.map(item => 1 / item.variance);
  let sumWeights = 0;
  for (const weight of weights) sumWeights += weight;
  let fixedNumerator = 0;
  for (let index = 0; index < effects.length; index++) fixedNumerator += effects[index].effect * weights[index];
  const fixed = fixedNumerator / sumWeights;
  let q = 0;
  for (let index = 0; index < effects.length; index++) q += weights[index] * (effects[index].effect - fixed) ** 2;
  const df = effects.length - 1;
  let squaredWeights = 0;
  for (const weight of weights) squaredWeights += weight ** 2;
  const c = sumWeights - squaredWeights / sumWeights;
  const tauSquared = Math.max(0, (q - df) / c);
  const randomWeights = effects.map(item => 1 / (item.variance + tauSquared));
  let randomSum = 0;
  for (const weight of randomWeights) randomSum += weight;
  let estimateNumerator = 0;
  for (let index = 0; index < effects.length; index++) estimateNumerator += effects[index].effect * randomWeights[index];
  const estimate = estimateNumerator / randomSum;
  const standardError = Math.sqrt(1 / randomSum);
  return {
    method: 'mean-difference-B-minus-A/DL-v1',
    k: effects.length,
    estimate,
    standardError,
    lower95: estimate - Z * standardError,
    upper95: estimate + Z * standardError,
    tauSquared,
    q,
    iSquared: q > 0 ? Math.max(0, (q - df) / q) * 100 : 0,
  };
}

// --- Student t for the parallel estimator ------------------------------------------------------

function logGamma(value: number): number {
  // Lanczos approximation, g = 7, n = 9. Absolute error is far below the 1e-7 tolerance.
  const coefficients = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (value < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * value)) - logGamma(1 - value);
  const shifted = value - 1;
  let sum = coefficients[0];
  for (let index = 1; index < 9; index++) sum += coefficients[index] / (shifted + index);
  const t = shifted + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (shifted + 0.5) * Math.log(t) - t + Math.log(sum);
}

/** Regularized incomplete beta I_x(a, b) by the Lentz continued fraction. */
function regularizedBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return (front * betaContinuedFraction(a, b, x)) / a;
  return 1 - (front * betaContinuedFraction(b, a, 1 - x)) / b;
}

function betaContinuedFraction(a: number, b: number, x: number): number {
  const maxIterations = 300;
  const epsilon = 1e-15;
  const tiny = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIterations; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < epsilon) break;
  }
  return h;
}

/** P(T ≤ t) for t ≥ 0; the design writes 1 − ½·I_x(df/2, ½), x = df/(df + t²). */
export function studentTCdf(t: number, df: number): number {
  if (!(df > 0)) throw new Error('Degrees of freedom must be positive');
  if (t <= 0) return 0.5;
  return 1 - 0.5 * regularizedBeta(df / (df + t * t), df / 2, 0.5);
}

/** 0.975 quantile by 200 bisection steps on [0, 1000], as the design prescribes. */
export function studentTQuantile975(df: number): number {
  let low = 0;
  let high = 1000;
  for (let step = 0; step < 200; step++) {
    const middle = (low + high) / 2;
    if (studentTCdf(middle, df) < 0.975) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** Participants the parallel estimator can use: exactly one condition across their rows. */
export function parallelParticipantCount(rows: StudyRow[]): number {
  const groups = groupRows(rows);
  let count = 0;
  for (const records of groups.values()) if (new Set(records.map(row => row.condition)).size === 1) count++;
  return count;
}

/**
 * `difference-in-means/Welch-v1`. Each participant's outcome is the mean of their in-window values.
 * Returns `null` when an arm has fewer than two participants or zero variance.
 */
export function parallelWelchEstimate(rows: StudyRow[]): ParallelEstimate | null {
  const groups = groupRows(rows);
  const arms: Record<'A' | 'B', { participant: string; outcome: number }[]> = { A: [], B: [] };
  for (const participant of [...groups.keys()].sort(compareText)) {
    const records = groups.get(participant)!;
    const conditions = new Set(records.map(row => row.condition));
    if (conditions.size !== 1) continue;
    const condition = records[0].condition;
    arms[condition].push({ participant, outcome: mean(records.map(row => row.value)) });
  }
  if (arms.A.length < 2 || arms.B.length < 2) return null;
  const valuesA = arms.A.map(item => item.outcome);
  const valuesB = arms.B.map(item => item.outcome);
  const varianceA = variance(valuesA);
  const varianceB = variance(valuesB);
  if (!(varianceA > 0) || !(varianceB > 0)) return null;
  const estimate = mean(valuesB) - mean(valuesA);
  // sA = var(mA)/|mA| is the squared standard error contribution of arm A.
  const sA = varianceA / valuesA.length;
  const sB = varianceB / valuesB.length;
  const standardError = Math.sqrt(sA + sB);
  const denominator = sA ** 2 / (valuesA.length - 1) + sB ** 2 / (valuesB.length - 1);
  const degreesOfFreedom = denominator > 0 ? (sA + sB) ** 2 / denominator : Number.POSITIVE_INFINITY;
  const critical = studentTQuantile975(degreesOfFreedom);
  return {
    method: 'difference-in-means/Welch-v1',
    k: valuesA.length + valuesB.length,
    nA: valuesA.length,
    nB: valuesB.length,
    estimate,
    standardError,
    lower95: estimate - critical * standardError,
    upper95: estimate + critical * standardError,
    degreesOfFreedom,
  };
}

// --- Freeze commitments (shared with the verifier and the reviewer export) ---------------------

function sha256(...chunks: (string | Uint8Array)[]) {
  const hash = createHash('sha256');
  for (const chunk of chunks) hash.update(chunk);
  return hash.digest('hex');
}

/**
 * `participantDigest = SHA-256(utf8("datalyst/study/rows/v1") ‖ 0x00 ‖ rowNonce ‖ utf8(JCS({pseudonym, rows})))`.
 * `rows` is the participant's own sorted `{day, condition, value}` list; the pseudonym is separate.
 */
export function participantDigest(rowNonce: Uint8Array, pseudonym: string, rows: unknown[]): string {
  if (rowNonce.length !== 32) throw new Error('Row nonce must be 32 bytes');
  return sha256(ROWS_DOMAIN, Buffer.from([0]), rowNonce, canonicalJson({ pseudonym, rows }));
}

/** `rowsHash = SHA-256(JCS(sorted list of participantDigest hex strings))`. */
export function rowsHash(digests: string[]): string {
  for (const digest of digests) if (!/^[0-9a-f]{64}$/.test(digest)) throw new Error('Expected 32-byte lowercase hex');
  return sha256(canonicalJson([...digests].sort()));
}

export const analysisLimitations = 'Exploratory mean difference (B − A) in the protocol outcome unit. Within-person variance assumes independent daily errors; serial correlation, carryover, missingness and adherence can bias estimates and intervals. The normal approximate DL interval can be too narrow with few participants. No causal or clinical conclusion is warranted from this estimate alone. No imputation, per-protocol filtering or multiple-outcome selection is performed.';
