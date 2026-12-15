import { studyProtocolV2Schema, type StudyProtocolV2 } from './protocol';

/**
 * The setup form and the JSON import must build the same protocol object from the same plan, so
 * both go through this module: one empty draft, one validator, one place that decides what a
 * rejected field means. The lock validator in `protocol.ts` stays the only authority.
 */
export type SetupFieldError =
  | 'required'
  | 'tooShort'
  | 'tooLong'
  | 'invalid'
  | 'number'
  | 'date'
  | 'blockSizeEven'
  | 'outcomeRange'
  | 'methodMismatch'
  | 'startDatePast';

export type SetupFieldErrors = Record<string, SetupFieldError>;

type Issue = { code: string; path: PropertyKey[]; message: string; keys?: PropertyKey[] };

type SetupValidation =
  | { status: 'ok'; protocol: StudyProtocolV2 }
  | { status: 'invalid'; errors: SetupFieldErrors };

type SetupImport = SetupValidation | { status: 'syntax' };

/** Rules the schema states in words, so the form can name the rule instead of repeating a message. */
const ruleByPath: Record<string, SetupFieldError> = {
  outcome: 'outcomeRange',
  'analysis.primary': 'methodMismatch',
};

/** The route rejects a request body above this length, so the plan has to fit before it is sent. */
export const maxSetupPlanSize = 24000;

/** The form offers twenty analysis lines; the protocol contract allows more than the form can hold. */
export const maxExploratoryAnalyses = 20;

/** Errors that belong to the whole plan have no control to sit under. */
export const planErrorPath = '';

/** One week ahead, in UTC, because the lock rejects a start date that has already passed. */
export function setupStartDate(today: Date) {
  const start = new Date(today.getTime());
  start.setUTCDate(start.getUTCDate() + 7);
  return start.toISOString().slice(0, 10);
}

function isCalendarDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** A draft that is complete enough to edit and incomplete enough that it cannot be created. */
export function emptySetupProtocol(today = new Date()): StudyProtocolV2 {
  return {
    schemaVersion: 'datalyst.study.v2',
    hypothesis: '',
    startDate: setupStartDate(today),
    durationDays: 14,
    intervention: { name: '', a: '', b: '' },
    team: { sponsor: '', investigator: '', coordinator: '', participantContact: '', incidentContact: '' },
    ethics: { determination: '', approvingBody: '', reference: '' },
    eligibility: { inclusion: '', exclusion: '', minAge: 18, questions: [], maxConcurrentStudies: 1 },
    consent: { version: '1.0', texts: { en: '' } },
    design: { type: 'within-person-blocks', blockSize: 4 },
    outcome: { name: '', unit: '', min: 0, max: 10, windowDays: 1 },
    analysis: { primary: 'mean-difference-B-minus-A/DL-v1', exploratory: [], targetSampleSize: 20, sampleSizeRationale: '', cutoffGraceDays: 2, minCellSize: 5 },
    compensation: { type: 'none' },
    retention: { withdrawalData: 'exclude-all', months: 12 },
  };
}

export function setupFieldErrors(issues: readonly Issue[], options: { startDatePast?: boolean } = {}): SetupFieldErrors {
  const errors: SetupFieldErrors = {};
  for (const issue of issues) {
    // A strict object reports the keys it does not know on the object's own path, so name them.
    const path = issue.code === 'unrecognized_keys' && issue.keys?.length
      ? [...issue.path, ...issue.keys].map(String).join('.')
      : issue.path.map(String).join('.');
    const rule = ruleByPath[path];
    // The past check only runs on a real calendar date, so anything else is a malformed date.
    const kind: SetupFieldError = path === 'startDate' ? (options.startDatePast ? 'startDatePast' : 'date')
      : rule ?? (issue.code === 'invalid_type' ? 'required'
        : issue.code === 'too_small' ? 'tooShort'
          : issue.code === 'too_big' ? 'tooLong'
            : issue.code === 'not_multiple_of' ? 'blockSizeEven'
              : 'invalid');
    // The scale is checked on the pair, so both ends carry the message.
    if (path === 'outcome') {
      errors['outcome.min'] ??= kind;
      errors['outcome.max'] ??= kind;
      continue;
    }
    errors[path] ??= kind;
  }
  return errors;
}

export function validateSetupProtocol(value: unknown, today = new Date()): SetupValidation {
  const parsed = studyProtocolV2Schema.safeParse(value);
  if (parsed.success) return { status: 'ok', protocol: parsed.data };
  const candidate = typeof value === 'object' && value !== null ? (value as { startDate?: unknown }).startDate : undefined;
  const startDatePast = typeof candidate === 'string'
    && isCalendarDay(candidate) && candidate < today.toISOString().slice(0, 10);
  return { status: 'invalid', errors: setupFieldErrors(parsed.error.issues, { startDatePast }) };
}

/** The secondary path: an AI-drafted plan pasted in, then held to the same validator. */
export function importSetupProtocol(text: string): SetupImport {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { status: 'syntax' };
  }
  return validateSetupProtocol(raw);
}

/** Copy on write for one dotted path, so the form never mutates the protocol it renders. */
export function setProtocolField<T extends object>(value: T, path: string, next: unknown): T {
  const result = structuredClone(value) as Record<string, unknown>;
  const parts = path.split('.');
  let cursor = result;
  for (const part of parts.slice(0, -1)) cursor = cursor[part] as Record<string, unknown>;
  cursor[parts[parts.length - 1]] = next;
  return result as T;
}

/** The consent method must follow the design, so one change sets both. */
export function withDesign(protocol: StudyProtocolV2, type: StudyProtocolV2['design']['type']): StudyProtocolV2 {
  const design: StudyProtocolV2['design'] = type === 'parallel-two-arm'
    ? { type: 'parallel-two-arm' }
    : { type: 'within-person-blocks', blockSize: protocol.design.type === 'within-person-blocks' ? protocol.design.blockSize : 4 };
  const primary = type === 'parallel-two-arm' ? 'difference-in-means/Welch-v1' : 'mean-difference-B-minus-A/DL-v1';
  return { ...protocol, design, analysis: { ...protocol.analysis, primary } };
}

/** An empty translation is an absent one: the schema rejects a Portuguese text under 30 characters. */
export function withPortugueseConsent(texts: StudyProtocolV2['consent']['texts'], value: string): StudyProtocolV2['consent']['texts'] {
  const next = { ...texts };
  if (value === '') delete next['pt-BR'];
  else next['pt-BR'] = value;
  return next;
}

/** An empty registry is an absent one, the same way an empty translation is. */
export function withEthicsRegistry(ethics: StudyProtocolV2['ethics'], name: string, url: string): StudyProtocolV2['ethics'] {
  const next = { ...ethics };
  if (name === '' && url === '') delete next.registry;
  else next.registry = { name, url };
  return next;
}

/** The textarea keeps the text as typed; the protocol holds one analysis per non-empty line. */
export function parseExploratoryAnalyses(text: string): string[] {
  return text.split('\n').map(line => line.trim()).filter(Boolean);
}

export function withExploratoryAnalyses(protocol: StudyProtocolV2, text: string): StudyProtocolV2 {
  return { ...protocol, analysis: { ...protocol.analysis, exploratory: parseExploratoryAnalyses(text) } };
}

export type NumericText =
  | { status: 'ok'; value: number }
  | { status: 'empty' }
  | { status: 'invalid' };

/** A numeric field keeps the text as typed: an empty or unreadable value is an error, never 0. */
export function parseNumericText(text: string): NumericText {
  const trimmed = text.trim();
  if (trimmed === '') return { status: 'empty' };
  // A comma is the decimal separator a Portuguese keyboard produces.
  const value = Number(trimmed.replace(',', '.'));
  return Number.isFinite(value) ? { status: 'ok', value } : { status: 'invalid' };
}

/**
 * Key order does not change the length of a JSON text, so this measures the canonical JSON of the
 * plan plus the name the request carries. The route caps the whole body at the same number.
 */
export function setupPlanSize(name: string, protocol: unknown): number {
  return JSON.stringify(protocol).length + name.length;
}

export function setupPlanTooLarge(name: string, protocol: unknown): boolean {
  return setupPlanSize(name, protocol) > maxSetupPlanSize;
}
