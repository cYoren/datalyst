import { z } from 'zod';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Use a real calendar date');

/** Portable contract: AI can draft it; only the authenticated researcher can approve it. */
export const studyProtocolSchema = z.object({
  schemaVersion: z.literal('datalyst.study.v1'),
  hypothesis: z.string().trim().min(10).max(2000),
  consentText: z.string().trim().min(30).max(10000),
  researcherContact: z.string().trim().min(5).max(300),
  startDate: day,
  durationDays: z.number().int().min(8).max(180),
  intervention: z.object({ name: z.string().trim().min(1).max(100), a: z.string().trim().min(1).max(300), b: z.string().trim().min(1).max(300) }).strict(),
  outcome: z.object({ name: z.string().trim().min(1).max(100), unit: z.string().trim().min(1).max(40), min: z.number().finite(), max: z.number().finite() }).strict().refine(value => value.min < value.max, 'Minimum must be less than maximum'),
  analysis: z.literal('mean-difference-B-minus-A/DL-v1'),
}).strict();

export type StudyProtocol = z.infer<typeof studyProtocolSchema>;

// JCS requires well-formed Unicode. Normalize before checking lengths or hashing.
const v2Text = (min: number, max: number) => z.string().refine(value => {
  // Use a portable check: not all supported Node versions expose isWellFormed().
  for (let i = 0; i < value.length; i++) {
    const unit = value.charCodeAt(i);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(++i);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
    } else if (unit >= 0xdc00 && unit <= 0xdfff) return false;
  }
  return true;
}, 'Invalid Unicode').transform(value => value.normalize('NFC').trim()).pipe(z.string().min(min).max(max));

const contact = v2Text(1, 2000);
const v2Day = v2Text(10, 10).pipe(day);
const outcomeV2 = z.object({
  name: v2Text(1, 100), unit: v2Text(1, 40), min: z.number().finite(), max: z.number().finite(),
  windowDays: z.number().int().min(1).default(1),
}).strict().refine(value => value.min < value.max, 'Minimum must be less than maximum');

/** Strict portable v2 lock contract. The date check is performed at parse time. */
export const studyProtocolV2RecordSchema = z.object({
  schemaVersion: z.literal('datalyst.study.v2'),
  hypothesis: v2Text(10, 2000),
  startDate: v2Day,
  durationDays: z.number().int().min(8).max(180),
  intervention: z.object({ name: v2Text(1, 100), a: v2Text(1, 300), b: v2Text(1, 300) }).strict(),
  team: z.object({ sponsor: contact, investigator: contact, coordinator: contact, participantContact: contact, incidentContact: contact }).strict(),
  ethics: z.object({ determination: contact, approvingBody: contact, reference: contact, registry: z.object({ name: contact, url: v2Text(1, 2048).pipe(z.url()) }).strict().optional() }).strict(),
  eligibility: z.object({ inclusion: contact, exclusion: contact, minAge: z.number().int().min(18), questions: z.array(z.object({ question: contact, qualifyingAnswer: z.boolean() }).strict()).max(10), maxConcurrentStudies: z.number().int().min(1).default(1) }).strict(),
  consent: z.object({ version: v2Text(1, 100), texts: z.object({ en: v2Text(30, 10000), 'pt-BR': v2Text(30, 10000).optional() }).strict() }).strict(),
  design: z.discriminatedUnion('type', [
    z.object({ type: z.literal('within-person-blocks'), blockSize: z.number().int().min(2).max(8).multipleOf(2) }).strict(),
    z.object({ type: z.literal('parallel-two-arm') }).strict(),
  ]),
  outcome: outcomeV2,
  analysis: z.object({
    primary: z.enum(['mean-difference-B-minus-A/DL-v1', 'difference-in-means/Welch-v1']),
    exploratory: z.array(contact), targetSampleSize: z.number().int().min(1).max(200),
    sampleSizeRationale: contact, cutoffGraceDays: z.number().int().min(0).max(14),
    minCellSize: z.number().int().min(3).default(5),
  }).strict(),
  compensation: z.object({ type: z.literal('none') }).strict(),
  retention: z.object({ withdrawalData: z.literal('exclude-all'), months: z.number().int().min(1) }).strict(),
}).strict().superRefine((value, ctx) => {
  const expected = value.design.type === 'within-person-blocks' ? 'mean-difference-B-minus-A/DL-v1' : 'difference-in-means/Welch-v1';
  if (value.analysis.primary !== expected) ctx.addIssue({ code: 'custom', path: ['analysis', 'primary'], message: 'Method must match design' });
});

/** Use at lock time. Historical committed records remain readable after their start date. */
export const studyProtocolV2Schema = studyProtocolV2RecordSchema.superRefine((value, ctx) => {
  if (value.startDate < new Date().toISOString().slice(0, 10)) ctx.addIssue({ code: 'custom', path: ['startDate'], message: 'Start date cannot be in the past' });
});

export type StudyProtocolV2 = z.infer<typeof studyProtocolV2Schema>;

/** Strict participant join body for a v2 study: consent, lock binding and eligibility answers. */
export const studyJoinV2Schema = z.object({
  protocolHash: z.string().length(64),
  accepted: z.literal(true),
  lockCommitment: z.string().regex(/^[0-9a-f]{64}$/),
  consentVersion: z.string().min(1).max(100),
  locale: z.enum(['en', 'pt-BR']),
  consentHash: z.string().regex(/^[0-9a-f]{64}$/),
  eligibilityAnswers: z.array(z.boolean()).max(10),
}).strict();
export type StudyJoinV2 = z.infer<typeof studyJoinV2Schema>;

// Every disclosure text ever shown, oldest first. Never edit or remove one: historical locks commit to its hash.
export const participationDisclosureVersions = ['Researchers receive your study pseudonym, scheduled study day, condition and numeric outcome from the assigned outcome tracker only. They do not receive your name, email, notes or other trackers. You may withdraw at any time; future dashboards and exports exclude all your observations. Copies already exported cannot be recalled. Your personal trackers and entries remain yours. A researcher may share a pseudonymous export with an AI service or explicitly grant a research API key access to study evidence. Pseudonymous data is not anonymous.'] as const;
export const participationDisclosure = participationDisclosureVersions[participationDisclosureVersions.length - 1];

export function endDate(protocol: StudyProtocol) {
  const date = new Date(`${protocol.startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + protocol.durationDays - 1);
  return date.toISOString().slice(0, 10);
}

export const exampleProtocol: StudyProtocol = {
  schemaVersion: 'datalyst.study.v1',
  hypothesis: 'A short morning walk improves self-reported focus compared with a usual morning.',
  consentText: 'This is a voluntary pilot study. Track daily focus after a usual morning or a short walk. Stop if uncomfortable. No payment or medical benefit is promised.',
  researcherContact: 'Replace with the study team contact before recruiting',
  startDate: '2026-11-01', durationDays: 14,
  intervention: { name: 'Morning routine', a: 'Usual morning', b: 'Short morning walk' },
  outcome: { name: 'Daily focus', unit: 'points', min: 0, max: 10 },
  analysis: 'mean-difference-B-minus-A/DL-v1',
};
