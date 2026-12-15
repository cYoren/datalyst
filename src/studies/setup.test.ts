import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { canonicalJson } from '@/lib/crypto/eas';
import { participationDisclosure } from './protocol';
import {
  emptySetupProtocol, importSetupProtocol, maxSetupPlanSize, parseExploratoryAnalyses, parseNumericText,
  setProtocolField, setupFieldErrors, setupPlanSize, setupPlanTooLarge, setupStartDate,
  validateSetupProtocol, withDesign, withEthicsRegistry, withExploratoryAnalyses, withPortugueseConsent,
} from './setup';

const completePlan = {
  ...emptySetupProtocol(new Date('2099-01-01T00:00:00Z')),
  hypothesis: 'A short walk in the morning improves self-reported focus.',
  startDate: '2099-02-01',
  intervention: { name: 'Morning routine', a: 'Usual morning', b: 'Short walk' },
  team: { sponsor: 'MedHub', investigator: 'Investigator', coordinator: 'Coordinator', participantContact: 'study@example.invalid', incidentContact: 'incident@example.invalid' },
  ethics: { determination: 'Exempt for low risk behavioural research.', approvingBody: 'Local board', reference: 'REF-1' },
  eligibility: { inclusion: 'Adults who track focus daily.', exclusion: 'People on rotating shifts.', minAge: 18, questions: [], maxConcurrentStudies: 1 },
  consent: { version: '1.0', texts: { en: 'I understand this is a voluntary study and I may withdraw at any time.' } },
  outcome: { name: 'Daily focus', unit: 'points', min: 0, max: 10, windowDays: 1 },
  analysis: { primary: 'mean-difference-B-minus-A/DL-v1' as const, exploratory: [], targetSampleSize: 20, sampleSizeRationale: 'Detect a one point change with 20 adults.', cutoffGraceDays: 2, minCellSize: 5 },
};

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

describe('study setup contract', () => {
  it('starts a week ahead in UTC and never in the past', () => {
    expect(setupStartDate(new Date('2026-12-29T12:00:00Z'))).toBe('2027-01-05');
    expect(emptySetupProtocol(new Date('2026-12-29T12:00:00Z')).startDate).toBe('2027-01-05');
  });

  it('accepts a complete plan and rejects an empty one', () => {
    expect(validateSetupProtocol(completePlan).status).toBe('ok');
    const empty = validateSetupProtocol(emptySetupProtocol());
    expect(empty.status).toBe('invalid');
    if (empty.status !== 'invalid') return;
    expect(empty.errors.hypothesis).toBe('tooShort');
    expect(empty.errors['consent.texts.en']).toBe('tooShort');
    expect(empty.errors['team.sponsor']).toBe('tooShort');
  });

  it('names the rule instead of repeating the schema message', () => {
    const rejected = validateSetupProtocol({
      ...completePlan,
      startDate: '2020-01-01',
      outcome: { ...completePlan.outcome, min: 20, max: 10 },
      design: { type: 'within-person-blocks', blockSize: 3 },
      analysis: { ...completePlan.analysis, primary: 'difference-in-means/Welch-v1' },
    });
    expect(rejected.status).toBe('invalid');
    if (rejected.status !== 'invalid') return;
    expect(rejected.errors.startDate).toBe('startDatePast');
    expect(rejected.errors['outcome.min']).toBe('outcomeRange');
    expect(rejected.errors['outcome.max']).toBe('outcomeRange');
    expect(rejected.errors['design.blockSize']).toBe('blockSizeEven');
    expect(rejected.errors['analysis.primary']).toBe('methodMismatch');
  });

  it('imports the same plan to the same canonical bytes as the validator produces', () => {
    const imported = importSetupProtocol(JSON.stringify(completePlan));
    expect(imported.status).toBe('ok');
    if (imported.status !== 'ok') return;
    const validated = validateSetupProtocol(completePlan);
    if (validated.status !== 'ok') throw new Error('expected a valid plan');
    expect(canonicalJson(imported.protocol)).toBe(canonicalJson(validated.protocol));
    expect(sha256(canonicalJson(imported.protocol))).toBe(sha256(canonicalJson(validated.protocol)));
    // The hash the server stores for a v2 study is over the canonical JSON of the protocol.
    expect(sha256(canonicalJson(imported.protocol))).toBe(sha256(canonicalJson(completePlan)));
  });

  it('reports unreadable JSON apart from a plan that breaks a rule', () => {
    expect(importSetupProtocol('{ "draft": ')).toEqual({ status: 'syntax' });
    const rejected = importSetupProtocol(JSON.stringify({ ...completePlan, consent: { version: '1.0', texts: { en: 'short' } } }));
    expect(rejected.status).toBe('invalid');
  });

  it('normalizes the same way an import does', () => {
    const imported = importSetupProtocol(JSON.stringify({ ...completePlan, hypothesis: `  ${completePlan.hypothesis}  ` }));
    if (imported.status !== 'ok') throw new Error('expected a valid plan');
    expect(imported.protocol.hypothesis).toBe(completePlan.hypothesis);
    expect(imported.protocol.consent.texts.en).not.toContain(participationDisclosure);
  });

  it('copies on write so a rendered protocol is never mutated', () => {
    const next = setProtocolField(completePlan, 'analysis.targetSampleSize', 40);
    expect(next.analysis.targetSampleSize).toBe(40);
    expect(completePlan.analysis.targetSampleSize).toBe(20);
  });

  it('keeps the analysis method and the design together', () => {
    const parallel = withDesign(completePlan, 'parallel-two-arm');
    expect(parallel.design).toEqual({ type: 'parallel-two-arm' });
    expect(parallel.analysis.primary).toBe('difference-in-means/Welch-v1');
    const back = withDesign(parallel, 'within-person-blocks');
    expect(back.design).toEqual({ type: 'within-person-blocks', blockSize: 4 });
    expect(back.analysis.primary).toBe('mean-difference-B-minus-A/DL-v1');
  });

  it('treats an empty translation as an absent one', () => {
    expect(withPortugueseConsent({ en: 'text' }, '')).toEqual({ en: 'text' });
    expect(withPortugueseConsent({ en: 'text' }, 'texto')).toEqual({ en: 'text', 'pt-BR': 'texto' });
  });

  it('separates a malformed start date from one that is already past', () => {
    const malformed = validateSetupProtocol({ ...completePlan, startDate: '2020-13-01' });
    expect(malformed.status).toBe('invalid');
    if (malformed.status !== 'invalid') return;
    expect(malformed.errors.startDate).toBe('date');

    const past = validateSetupProtocol({ ...completePlan, startDate: '2020-01-01' });
    expect(past.status).toBe('invalid');
    if (past.status !== 'invalid') return;
    expect(past.errors.startDate).toBe('startDatePast');
  });

  it('reads a number from the text the researcher typed, never from an empty one', () => {
    expect(parseNumericText('')).toEqual({ status: 'empty' });
    expect(parseNumericText('   ')).toEqual({ status: 'empty' });
    expect(parseNumericText('not a number')).toEqual({ status: 'invalid' });
    expect(parseNumericText('12')).toEqual({ status: 'ok', value: 12 });
    // A Portuguese keyboard types a comma, and a scale may start below zero.
    expect(parseNumericText('-1,5')).toEqual({ status: 'ok', value: -1.5 });
  });

  it('turns the analysis textarea into one analysis per non-empty line', () => {
    expect(parseExploratoryAnalyses('sleep latency\n\n  wake count  \n')).toEqual(['sleep latency', 'wake count']);
    const draft = withExploratoryAnalyses(completePlan, 'sleep latency\n');
    expect(draft.analysis.exploratory).toEqual(['sleep latency']);
    // The draft is a copy: the plan being rendered is never mutated.
    expect(completePlan.analysis.exploratory).toEqual([]);
  });

  it('treats an empty ethics registry as an absent one', () => {
    const registered = withEthicsRegistry(completePlan.ethics, 'ReBEC', 'https://example.invalid/registry');
    expect(registered.registry).toEqual({ name: 'ReBEC', url: 'https://example.invalid/registry' });
    expect(withEthicsRegistry(registered, '', '').registry).toBeUndefined();
    expect(validateSetupProtocol({ ...completePlan, ethics: registered }).status).toBe('ok');
  });

  it('measures the plan against the body the route accepts', () => {
    expect(setupPlanTooLarge('Pilot', completePlan)).toBe(false);
    const long = { ...completePlan, consent: { version: '1.0', texts: { en: 'x'.repeat(maxSetupPlanSize) } } };
    expect(setupPlanSize('Pilot', long)).toBeGreaterThan(maxSetupPlanSize);
    expect(setupPlanTooLarge('Pilot', long)).toBe(true);
  });

  it('names the unknown keys a strict object rejects', () => {
    expect(setupFieldErrors([{ code: 'unrecognized_keys', path: ['design'], keys: ['blockSize'], message: 'Unrecognized key' }]))
      .toEqual({ 'design.blockSize': 'invalid' });
  });
  it('maps an unknown field issue to a generic message rather than dropping it', () => {
    expect(setupFieldErrors([{ code: 'invalid_union', path: ['design'], message: 'Invalid input' }])).toEqual({ design: 'invalid' });
  });
});
