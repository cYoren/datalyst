import { describe, expect, it } from 'vitest';
import { canonicalJson } from '@/lib/crypto/eas';
import { studyProtocolV2RecordSchema, studyProtocolV2Schema } from './protocol';

const fixture = () => ({
  schemaVersion: 'datalyst.study.v2', hypothesis: 'A sample hypothesis', startDate: '2099-01-01', durationDays: 14,
  intervention: { name: 'Activity', a: 'Rest', b: 'Walk' },
  team: { sponsor: 'Sponsor', investigator: 'Investigator', coordinator: 'Coordinator', participantContact: 'Contact', incidentContact: 'Safety' },
  ethics: { determination: 'Approved', approvingBody: 'Board', reference: '123' },
  eligibility: { inclusion: 'Adults', exclusion: 'None', minAge: 18, questions: [{ question: 'Adult?', qualifyingAnswer: true }] },
  consent: { version: '1', texts: { en: 'I understand this is a voluntary research study.' } },
  design: { type: 'within-person-blocks', blockSize: 4 },
  outcome: { name: 'Focus', unit: 'points', min: 0, max: 10 },
  analysis: { primary: 'mean-difference-B-minus-A/DL-v1', exploratory: [], targetSampleSize: 20, sampleSizeRationale: 'Pilot', cutoffGraceDays: 2 },
  compensation: { type: 'none' }, retention: { withdrawalData: 'exclude-all', months: 12 },
});

describe('study protocol v2', () => {
  it('normalizes form and imported JSON into identical canonical bytes', () => {
    for (const [formName, importedName] of [['Cafe\u0301', 'Café'], ['A\u030angström', 'Ångström'], ['Plain', 'Plain']]) {
      const form = fixture(); form.team.sponsor = formName;
      const imported = fixture(); imported.team.sponsor = importedName;
      expect(canonicalJson(studyProtocolV2Schema.parse(form))).toBe(canonicalJson(studyProtocolV2Schema.parse(JSON.parse(JSON.stringify(imported)))));
    }
  });
  it('rejects unpaired surrogates and invalid lock fields', () => {
    const p = fixture(); p.team.sponsor = '\ud800';
    expect(studyProtocolV2Schema.safeParse(p).success).toBe(false);
    const q = fixture(); q.analysis.targetSampleSize = 201;
    expect(studyProtocolV2Schema.safeParse(q).success).toBe(false);
    const r = fixture(); r.startDate = '2000-01-01';
    expect(studyProtocolV2Schema.safeParse(r).success).toBe(false);
    const s = fixture(); s.ethics.determination = '';
    expect(studyProtocolV2Schema.safeParse(s).success).toBe(false);
  });
  it('rejects each specified lock blocker', () => {
    const bad: unknown[] = [];
    const noEthics = fixture(); noEthics.ethics.determination = ''; bad.push(noEthics);
    const cap = fixture(); cap.analysis.targetSampleSize = 201; bad.push(cap);
    const past = fixture(); past.startDate = '2000-01-01'; bad.push(past);
    expect(studyProtocolV2RecordSchema.safeParse(past).success).toBe(true);
    const cell = fixture(); bad.push({ ...cell, analysis: { ...cell.analysis, minCellSize: 2 } });
    const answer = fixture(); bad.push({ ...answer, eligibility: { ...answer.eligibility, questions: [{ question: 'Adult?' }] } });
    const age = fixture(); age.eligibility.minAge = 17; bad.push(age);
    const mismatch = fixture(); mismatch.analysis.primary = 'difference-in-means/Welch-v1'; bad.push(mismatch);
    for (const input of bad) expect(studyProtocolV2Schema.safeParse(input).success).toBe(false);
  });
});
