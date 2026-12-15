// @vitest-environment node
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exampleProtocol, studyProtocolSchema } from './protocol';
import { assertConsent, assertStudyMember, canShareParticipant, rowsToCsv, studyCalendarDay } from './policy';

const db = vi.hoisted(() => {
  const tx = { $queryRaw: vi.fn(), studyMember: { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() }, study: { findUniqueOrThrow: vi.fn(), findUnique: vi.fn(), create: vi.fn() }, studyParticipant: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), count: vi.fn(), create: vi.fn() }, habitEntry: { findMany: vi.fn() }, studyReceipt: { findFirst: vi.fn() }, apiKeyUsage: { upsert: vi.fn(async () => ({ count: 1 })) }, experiment: { updateMany: vi.fn(), create: vi.fn() }, habit: { updateMany: vi.fn(), create: vi.fn() }, user: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn() } };
  return { ...tx, $transaction: vi.fn(async (fn: (value: typeof tx) => unknown) => fn(tx)) };
});
vi.mock('@/lib/prisma', () => ({ prisma: db }));
const audit = vi.hoisted(() => vi.fn());
const attestation = vi.hoisted(() => ({ updateExperimentInTransaction: vi.fn(), issueAttestation: vi.fn() }));
vi.mock('@/services/attestation.service', () => attestation);
vi.mock('@/studies/audit', () => ({ appendAuditEvent: audit }));
import { addStudyMember, createStudy, changeStudy, joinStudy, participantView, protocolHash, resetInvitationRateLimits, studyEvidence, withdraw } from './service';
import { protocolFixture } from './record-fixture';

const protocol = { ...exampleProtocol, startDate: '2026-01-01' };
const hash = protocolHash(protocol);
const participant = { id: 'internal-participant', userId: 'private-account', studyId: 'study', pseudonym: 'P-abc123', outcomeHabitId: 'assigned-outcome', outcomeVariableId: 'assigned-variable', interventionHabitId: 'assigned-intervention', experimentId: 'assigned-experiment', withdrawnAt: null, consent: { protocolHash: hash, acceptedAt: new Date('2026-01-01') }, assignments: [{ date: '2026-01-01', condition: 'A' }, { date: '2026-01-02', condition: 'B' }, { date: '2026-01-03', condition: 'A' }] };

describe('study authorization, consent and privacy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.studyMember.findUnique.mockResolvedValue({ role: 'OWNER' });
    db.study.findUniqueOrThrow.mockResolvedValue({ id: 'study', name: 'Pilot', status: 'RECRUITING', protocol, protocolHash: hash, joinCode: 'invite-secret' });
    db.studyParticipant.findMany.mockResolvedValue([participant]);
    db.studyParticipant.findUnique.mockResolvedValue(participant);
    db.habitEntry.findMany.mockResolvedValue([]);
    audit.mockResolvedValue({});
    resetInvitationRateLimits();
    db.apiKeyUsage.upsert.mockImplementation(async () => ({ count: 1 }));
  });
  it('rejects outsiders before reading any participant data', async () => {
    db.studyMember.findUnique.mockResolvedValue(null);
    await expect(studyEvidence('outsider', 'study')).rejects.toMatchObject({ status: 404 });
    expect(db.studyParticipant.findMany).not.toHaveBeenCalled();
    expect(db.habitEntry.findMany).not.toHaveBeenCalled();
    expect(db.studyMember.findUnique).toHaveBeenCalledWith({ where: { studyId_userId: { studyId: 'study', userId: 'outsider' } } });
  });
  it('uses the participant calendar day across UTC midnight and for consent filtering', async () => {
    expect(studyCalendarDay(new Date('2026-01-02T01:00:00Z'), 'America/Los_Angeles')).toBe('2026-01-01');
    expect(studyCalendarDay(new Date('2026-01-01T16:30:00Z'), 'Asia/Tokyo')).toBe('2026-01-02');
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T16:30:00Z'));
      db.studyParticipant.findMany.mockResolvedValue([{ ...participant, user: { timezone: 'Asia/Tokyo' }, consent: { protocolHash: hash, acceptedAt: new Date('2026-01-01T16:00:00Z') } }]);
      db.habitEntry.findMany.mockResolvedValue(['2026-01-01', '2026-01-02'].map(date => ({ logicalDate: new Date(date), subvariableEntries: [{ numericValue: 4 }] })));
      expect((await studyEvidence('researcher', 'study')).rows).toEqual([{ participant: 'P-abc123', day: 2, condition: 'B', value: 4 }]);
    } finally { vi.useRealTimers(); }
  });
  it('completes a strict v2 join with the full consent payload', async () => {
    const code = 'c'.repeat(36);
    const v2Hash = protocolHash(protocolFixture);
    const lockRecord = { protocolHash: v2Hash, consentHashes: { en: createHash('sha256').update(protocolFixture.consent.texts.en).digest('hex') } };
    const studyRow = { id: 'study', name: 'V2', status: 'RECRUITING', pausedAt: null, protocol: protocolFixture, protocolHash: v2Hash, sponsorApprovedAt: new Date(), commitment: 'd'.repeat(64), allocationSeed: Buffer.alloc(32, 1), lockRecord };
    db.study.findUnique.mockResolvedValue(studyRow);
    db.study.findUniqueOrThrow.mockResolvedValue(studyRow);
    db.studyReceipt.findFirst.mockResolvedValue({ id: 'lock', record: lockRecord });
    db.user.findUniqueOrThrow.mockResolvedValue({ timezone: 'UTC' });
    db.studyParticipant.findUnique.mockResolvedValue(null);
    db.studyParticipant.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
    db.habit.create.mockResolvedValue({ id: 'habit', subvariables: [{ id: 'variable' }] });
    db.experiment.create.mockResolvedValue({ id: 'experiment' });
    db.studyParticipant.create.mockResolvedValue({ experimentId: 'experiment' });
    const consentHash = createHash('sha256').update(protocolFixture.consent.texts.en.normalize('NFC')).digest('hex');
    const body = { protocolHash: v2Hash, accepted: true as const, lockCommitment: studyRow.commitment, consentVersion: protocolFixture.consent.version, locale: 'en' as const, consentHash, eligibilityAnswers: [] };
    await expect(joinStudy('participant', code, body)).resolves.toEqual({ id: 'study', experimentId: 'experiment', enrolmentIndex: 0 });
    expect(db.studyParticipant.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ consent: { create: expect.objectContaining({ lockCommitment: studyRow.commitment, consentVersion: protocolFixture.consent.version, consentHash }) } }) }));
  });
  it('limits invitation lookups per user as well as per study', async () => {
    db.study.findUnique.mockResolvedValue(null);
    let count = 0;
    db.apiKeyUsage.upsert.mockImplementation(async () => ({ count: ++count }));
    for (let attempt = 0; attempt < 30; attempt++) {
      await expect(joinStudy('spammer', 'a'.repeat(36), 'x'.repeat(64), true)).rejects.toMatchObject({ status: 404 });
    }
    await expect(joinStudy('spammer', 'a'.repeat(36), 'x'.repeat(64), true)).rejects.toMatchObject({ status: 429 });
  });
  it('rejects a join when the published lock does not match the protocol', async () => {
    const code = 'd'.repeat(36);
    const v2Hash = protocolHash(protocolFixture);
    const studyRow = { id: 'study', name: 'V2', status: 'RECRUITING', pausedAt: null, protocol: protocolFixture, protocolHash: v2Hash, sponsorApprovedAt: new Date(), commitment: 'd'.repeat(64), allocationSeed: Buffer.alloc(32, 1), lockRecord: { protocolHash: 'e'.repeat(64), consentHashes: {} } };
    db.study.findUnique.mockResolvedValue(studyRow);
    db.study.findUniqueOrThrow.mockResolvedValue(studyRow);
    db.studyReceipt.findFirst.mockResolvedValue({ id: 'lock', record: studyRow.lockRecord });
    db.user.findUniqueOrThrow.mockResolvedValue({ timezone: 'UTC' });
    const consentHash = createHash('sha256').update(protocolFixture.consent.texts.en.normalize('NFC')).digest('hex');
    await expect(joinStudy('participant', code, { protocolHash: v2Hash, accepted: true, lockCommitment: studyRow.commitment, consentVersion: protocolFixture.consent.version, locale: 'en', consentHash, eligibilityAnswers: [] })).rejects.toMatchObject({ status: 409 });
  });
  it('excludes finished studies from the v2 concurrency limit', async () => {
    const code = 'b'.repeat(36);
    const v2Hash = protocolHash(protocolFixture);
    const lockRecord = { protocolHash: v2Hash, consentHashes: { en: createHash('sha256').update(protocolFixture.consent.texts.en).digest('hex') } };
    const studyRow = { id: 'study', name: 'V2', status: 'RECRUITING', pausedAt: null, protocol: protocolFixture, protocolHash: v2Hash, sponsorApprovedAt: new Date(), commitment: 'd'.repeat(64), allocationSeed: Buffer.alloc(32, 1), lockRecord };
    db.study.findUnique.mockResolvedValue(studyRow);
    db.study.findUniqueOrThrow.mockResolvedValue(studyRow);
    db.studyReceipt.findFirst.mockResolvedValue({ id: 'lock', record: lockRecord });
    db.user.findUniqueOrThrow.mockResolvedValue({ timezone: 'UTC' });
    db.studyParticipant.findUnique.mockResolvedValue(null);
    db.studyParticipant.count.mockResolvedValueOnce(1);
    const consentHash = createHash('sha256').update(protocolFixture.consent.texts.en.normalize('NFC')).digest('hex');
    await expect(joinStudy('participant', code, { protocolHash: v2Hash, accepted: true, lockCommitment: studyRow.commitment, consentVersion: protocolFixture.consent.version, locale: 'en', consentHash, eligibilityAnswers: [] })).rejects.toMatchObject({ status: 409 });
    expect(db.studyParticipant.count).toHaveBeenCalledWith({ where: { userId: 'participant', withdrawnAt: null, study: { protocolVersion: 2, status: { in: ['RECRUITING', 'COLLECTING'] } } } });
  });
  it('re-verifies the protocol hash inside the v1 enrolment transaction', async () => {
    const code = 'a'.repeat(36);
    db.study.findUnique.mockResolvedValue({ id: 'study', name: 'Pilot', protocol, protocolHash: hash, status: 'RECRUITING' });
    db.study.findUniqueOrThrow.mockResolvedValue({ id: 'study', name: 'Pilot', protocol, protocolHash: 'tampered-disclosure', joinCode: code });
    db.user.findUniqueOrThrow.mockResolvedValue({ timezone: 'UTC' });
    await expect(joinStudy('participant', code, hash, true)).rejects.toMatchObject({ status: 409 });
    expect(db.habit.create).not.toHaveBeenCalled();
  });
  it('grants a validated non-owner role and revokes any non-owner role', async () => {
    db.studyMember.findUnique.mockResolvedValueOnce({ role: 'OWNER' }).mockResolvedValueOnce(null);
    db.user.findUnique.mockResolvedValue({ id: 'target' });
    await expect(addStudyMember('owner', 'study', 'target', 'grant', 'SPONSOR')).resolves.toEqual({ ok: true, role: 'SPONSOR' });
    expect(db.studyMember.upsert).toHaveBeenCalledWith({ where: { studyId_userId: { studyId: 'study', userId: 'target' } }, create: { studyId: 'study', userId: 'target', role: 'SPONSOR' }, update: { role: 'SPONSOR' } });
    await addStudyMember('owner', 'study', 'target', 'revoke');
    expect(db.studyMember.deleteMany).toHaveBeenCalledWith({ where: { studyId: 'study', userId: 'target', role: { not: 'OWNER' } } });
  });
  it('refuses an OWNER grant and non-owners cannot manage roles', async () => {
    db.studyMember.findUnique.mockResolvedValue({ role: 'OWNER' });
    await expect(addStudyMember('owner', 'study', 'target', 'grant', 'OWNER' as never)).rejects.toMatchObject({ status: 400 });
    db.studyMember.findUnique.mockResolvedValue({ role: 'ANALYST' });
    await expect(addStudyMember('analyst', 'study', 'target', 'grant', 'SPONSOR')).rejects.toMatchObject({ status: 403 });
    expect(db.studyMember.upsert).not.toHaveBeenCalled();
  });
  it('analysts cannot open recruitment', async () => {
    db.studyMember.findUnique.mockResolvedValue({ role: 'ANALYST' });
    await expect(changeStudy('analyst', 'study', 'recruit')).rejects.toMatchObject({ status: 404 });
    expect(db.study.findUniqueOrThrow).not.toHaveBeenCalled();
  });
  it('scopes source queries to the consented outcome and excludes duplicate, out-of-range and unscheduled days', async () => {
    const entry = (date: string, value: number) => ({ logicalDate: new Date(date), subvariableEntries: [{ numericValue: value }], note: 'PRIVATE NOTE MUST NOT LEAK', userId: 'private-account' });
    db.habitEntry.findMany.mockResolvedValue([entry('2026-01-01', 4), entry('2026-01-02', 3), entry('2026-01-02', 6), entry('2026-01-03', 100), entry('2026-01-04', 2)]);
    const packet = await studyEvidence('researcher', 'study');
    expect(packet.rows).toEqual([{ participant: 'P-abc123', day: 1, condition: 'A', value: 4 }]);
    expect(packet.invalidDays).toBe(3);
    expect(JSON.stringify(packet)).not.toContain('private-account');
    expect(JSON.stringify(packet)).not.toContain('PRIVATE NOTE');
    expect(JSON.stringify(packet)).not.toContain('internal-participant');
    expect(db.habitEntry.findMany.mock.calls[0][0]).toMatchObject({ where: { habitId: 'assigned-outcome', userId: 'private-account' }, select: { logicalDate: true, subvariableEntries: { where: { subvariableId: 'assigned-variable' }, select: { numericValue: true } } } });
    expect(db.$queryRaw).toHaveBeenCalled();
  });
  it('revoked and stale consent cannot enter any future analysis or export', async () => {
    db.studyParticipant.findMany.mockResolvedValue([{ ...participant, withdrawnAt: new Date() }, { ...participant, pseudonym: 'stale', consent: { protocolHash: 'stale' } }]);
    const packet = await studyEvidence('researcher', 'study');
    expect(packet.rows).toEqual([]);
    expect(packet.participants).toEqual([]);
    expect(db.habitEntry.findMany).not.toHaveBeenCalled();
  });
  it('withdraws only the current actor, audits the absence of a reason, and archives study resources', async () => {
    await expect(withdraw('private-account', 'study')).resolves.toEqual({ withdrawn: true });
    expect(audit.mock.calls[0][1]).toMatchObject({ type: 'WITHDRAWN', payload: { reason: null } });
    audit.mockClear();
    await withdraw('private-account', 'study', 'side-effect');
    expect(db.studyParticipant.findUnique).toHaveBeenCalledWith({ where: { studyId_userId: { studyId: 'study', userId: 'private-account' } } });
    expect(db.studyParticipant.update).toHaveBeenCalledWith({ where: { id: 'internal-participant' }, data: { withdrawnAt: expect.any(Date) } });
    expect(db.habit.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['assigned-outcome', 'assigned-intervention'] }, userId: 'private-account' }, data: { archived: true } });
    expect(db.experiment.updateMany).toHaveBeenCalledWith({ where: { id: 'assigned-experiment', userId: 'private-account' }, data: { status: 'ARCHIVED' } });
    expect(audit.mock.calls[0][1]).toMatchObject({ payload: { reason: 'side-effect' } });
  });
  it('outsiders cannot withdraw another participant or view their consent', async () => {
    db.studyParticipant.findUnique.mockResolvedValue(null);
    await expect(withdraw('outsider', 'study')).rejects.toMatchObject({ status: 404 });
    await expect(participantView('outsider', 'study')).rejects.toMatchObject({ status: 404 });
    expect(db.studyParticipant.update).not.toHaveBeenCalled();
  });
  it('withdrawal is idempotent and does not unarchive or erase personal entries', async () => {
    db.studyParticipant.findUnique.mockResolvedValue({ ...participant, withdrawnAt: new Date() });
    await expect(withdraw('private-account', 'study')).resolves.toEqual({ withdrawn: true });
    expect(db.studyParticipant.update).not.toHaveBeenCalled();
    expect(db.habit.updateMany).not.toHaveBeenCalled();
  });
  it('requires current explicit consent and separates researcher membership from participation', () => {
    expect(() => assertConsent(hash, hash, true)).not.toThrow();
    expect(() => assertConsent(hash, 'outdated', true)).toThrow();
    expect(() => assertConsent(hash, hash, false)).toThrow();
    expect(() => assertStudyMember(null)).toThrow();
    expect(canShareParticipant(participant, hash)).toBe(true);
    expect(canShareParticipant({ ...participant, withdrawnAt: new Date() }, hash)).toBe(false);
  });
  it('creates a v2 study with the v2 protocol version and leaves v1 on v1', async () => {
    db.user.findUniqueOrThrow.mockResolvedValue({ timezone: 'UTC' });
    db.study.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'study', name: data.name, status: 'DRAFT', protocolVersion: data.protocolVersion }));
    const created = await createStudy('owner', 'Locked pilot', protocolFixture);
    expect(created.protocolVersion).toBe(2);
    expect(db.study.create.mock.calls[0][0].data).toMatchObject({ protocolVersion: 2, protocol: { schemaVersion: 'datalyst.study.v2' } });
    await createStudy('owner', 'V1 pilot', { ...exampleProtocol, startDate: '2099-01-01' });
    expect(db.study.create.mock.calls[1][0].data).toMatchObject({ protocolVersion: 1, protocol: { schemaVersion: 'datalyst.study.v1' } });
  });
  it('validates real dates, numeric bounds and rejects extra AI-generated keys', () => {
    expect(studyProtocolSchema.safeParse(exampleProtocol).success).toBe(true);
    expect(studyProtocolSchema.safeParse({ ...exampleProtocol, startDate: '2026-02-30' }).success).toBe(false);
    expect(studyProtocolSchema.safeParse({ ...exampleProtocol, outcome: { ...exampleProtocol.outcome, min: 20 } }).success).toBe(false);
    expect(studyProtocolSchema.safeParse({ ...exampleProtocol, arbitraryToolCall: 'send data' }).success).toBe(false);
    expect(protocolHash({ ...protocol, consentText: 'Changed consent text' })).not.toBe(hash);
    expect(rowsToCsv([{ participant: 'P-abc123', day: 1, condition: 'A', value: 4 }])).toBe('participant,day,condition,value\r\n"P-abc123","1","A","4"');
  });
});
