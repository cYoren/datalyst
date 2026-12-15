/**
 * Primary estimators, reimplemented from the open spec. Floating point must
 * agree to 1e-9 relative, so the operation order follows the spec literally:
 * sums run left to right over participants sorted by pseudonym (ascending
 * code-unit order) and over each participant's rows sorted by day.
 */

export const Z = 1.96;

export function mean(values) {
  let total = 0;
  for (const value of values) total += value;
  return total / values.length;
}

/** Sample variance with n - 1, computing the mean first. */
export function variance(values) {
  const average = mean(values);
  let total = 0;
  for (const value of values) {
    const delta = value - average;
    total += delta * delta;
  }
  return total / (values.length - 1);
}

function byPseudonym(a, b) {
  if (a.pseudonym < b.pseudonym) return -1;
  if (a.pseudonym > b.pseudonym) return 1;
  return 0;
}

function byDay(a, b) {
  return a.day - b.day;
}

/**
 * `mean-difference-B-minus-A/DL-v1`.
 * Input: [{ pseudonym, rows: [{ day, condition, value }] }].
 * Returns null when fewer than 2 participants remain.
 */
export function withinPersonEstimate(participants) {
  const effects = [];
  const ordered = [...participants].sort(byPseudonym);
  for (const participant of ordered) {
    const rows = [...participant.rows].sort(byDay);
    const a = rows.filter(row => row.condition === 'A').map(row => row.value);
    const b = rows.filter(row => row.condition === 'B').map(row => row.value);
    if (a.length < 2 || b.length < 2) continue;
    const v = variance(a) / a.length + variance(b) / b.length;
    if (!Number.isFinite(v) || v <= 0) continue;
    effects.push({ effect: mean(b) - mean(a), variance: v });
  }
  const k = effects.length;
  if (k < 2) return null;

  const weights = effects.map(item => 1 / item.variance);
  let W = 0;
  for (const weight of weights) W += weight;
  let weighted = 0;
  for (let index = 0; index < k; index += 1) weighted += weights[index] * effects[index].effect;
  const fixed = weighted / W;
  let Q = 0;
  for (let index = 0; index < k; index += 1) {
    const delta = effects[index].effect - fixed;
    Q += weights[index] * delta * delta;
  }
  const df = k - 1;
  let squaredWeights = 0;
  for (const weight of weights) squaredWeights += weight * weight;
  const C = W - squaredWeights / W;
  const tauSquared = C > 0 ? Math.max(0, (Q - df) / C) : 0;

  const adjusted = effects.map(item => 1 / (item.variance + tauSquared));
  let adjustedTotal = 0;
  for (const weight of adjusted) adjustedTotal += weight;
  let adjustedWeighted = 0;
  for (let index = 0; index < k; index += 1) adjustedWeighted += adjusted[index] * effects[index].effect;
  const estimate = adjustedWeighted / adjustedTotal;
  const standardError = Math.sqrt(1 / adjustedTotal);
  const I2 = Q > 0 ? Math.max(0, (Q - df) / Q) * 100 : 0;

  return {
    method: 'mean-difference-B-minus-A/DL-v1',
    estimate,
    lower95: estimate - Z * standardError,
    upper95: estimate + Z * standardError,
    standardError,
    tauSquared,
    Q,
    df,
    I2,
    participants: k,
  };
}

function betaContinuedFraction(a, b, x) {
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
  for (let m = 1; m <= maxIterations; m += 1) {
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
    const step = d * c;
    h *= step;
    if (Math.abs(step - 1) < epsilon) break;
  }
  return h;
}

/** Regularized incomplete beta I_x(a, b). */
export function incompleteBeta(a, b, x) {
  if (!(x > 0)) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return (front * betaContinuedFraction(a, b, x)) / a;
  return 1 - (front * betaContinuedFraction(b, a, 1 - x)) / b;
}

function lgamma(value) {
  // Lanczos approximation, good to double precision for the shapes used here.
  const coefficients = [
    676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012,
    9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (value < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * value)) - lgamma(1 - value);
  let x = value - 1;
  let a = 0.99999999999980993;
  for (let index = 0; index < coefficients.length; index += 1) {
    a += coefficients[index] / (x + index + 1);
  }
  const t = x + coefficients.length - 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Student t CDF: 1 - 0.5 * I_x(df/2, 1/2), x = df / (df + t^2). */
export function studentTCdf(t, df) {
  const x = df / (df + t * t);
  return 1 - 0.5 * incompleteBeta(df / 2, 0.5, x);
}

/** 0.975 quantile by 200 bisection steps on [0, 1000]. */
export function studentTQuantile(df) {
  if (!(df > 0)) throw new Error('Degrees of freedom must be positive');
  let low = 0;
  let high = 1000;
  for (let step = 0; step < 200; step += 1) {
    const middle = (low + high) / 2;
    if (studentTCdf(middle, df) < 0.975) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/**
 * `difference-in-means/Welch-v1`.
 * Input: [{ pseudonym, condition: 'A'|'B', values: number[] }] where each
 * participant's values are their in-window outcome values.
 * Returns null when an arm has fewer than 2 participants or zero variance.
 */
export function parallelEstimate(participants) {
  const arms = { A: [], B: [] };
  const ordered = [...participants].sort(byPseudonym);
  for (const participant of ordered) {
    if (!Array.isArray(participant.values) || participant.values.length === 0) continue;
    if (participant.condition !== 'A' && participant.condition !== 'B') continue;
    arms[participant.condition].push({ pseudonym: participant.pseudonym, outcome: mean(participant.values) });
  }
  const a = arms.A;
  const b = arms.B;
  if (a.length < 2 || b.length < 2) return null;
  const valuesA = a.map(item => item.outcome);
  const valuesB = b.map(item => item.outcome);
  const varianceA = variance(valuesA);
  const varianceB = variance(valuesB);
  if (!(varianceA > 0) || !(varianceB > 0)) return null;

  const estimate = mean(valuesB) - mean(valuesA);
  const sA = varianceA / valuesA.length;
  const sB = varianceB / valuesB.length;
  const standardError = Math.sqrt(sA + sB);
  const df = (sA + sB) ** 2 / (sA ** 2 / (valuesA.length - 1) + sB ** 2 / (valuesB.length - 1));
  if (!Number.isFinite(df) || df <= 0) return null;
  const t = studentTQuantile(df);

  return {
    method: 'difference-in-means/Welch-v1',
    estimate,
    lower95: estimate - t * standardError,
    upper95: estimate + t * standardError,
    standardError,
    df,
    t,
    participantsA: valuesA.length,
    participantsB: valuesB.length,
    participants: valuesA.length + valuesB.length,
  };
}

/** |computed - reported| <= 1e-9 * max(1, |reported|), per the spec. */
export function agrees(computed, reported) {
  if (typeof computed !== 'number' || typeof reported !== 'number') return false;
  if (!Number.isFinite(computed) || !Number.isFinite(reported)) return false;
  return Math.abs(computed - reported) <= 1e-9 * Math.max(1, Math.abs(reported));
}
