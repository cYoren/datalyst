import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canonicalJson } from '@/lib/crypto/eas';
import { generateBlockedSchedule } from '@/stats/analysis';
import { analysisLimitations, participantEffects, randomEffectsMetaAnalysis, type StudyRow } from './analysis';
import { assertConsent, assertStudyMember, canShareParticipant, studyCalendarDay, StudyError, withdrawalReasons, type WithdrawalReason } from './policy';
import { endDate, participationDisclosure, studyJoinV2Schema, studyProtocolSchema, studyProtocolV2Schema, type StudyJoinV2, type StudyProtocolV2 } from './protocol';
import { issueAttestation, updateExperimentInTransaction } from '@/services/attestation.service';
import { allocateV2 } from './allocation';
import { appendAuditEvent } from './audit';
import { canStudy, type StudyActor } from './permissions';
import { checkSubjectRateLimit } from '@/lib/rate-limit';
import { onParticipantWithdrawal } from '@cloud/research';
import { isProUser } from '@/lib/billing/entitlement.server';
import { assertExperimentCapacity, assertTrackerCapacity } from '@/lib/billing/caps.server';

type Tx = Prisma.TransactionClient;
// Invitation limits are counted durably in ApiKeyUsage (one window per subject), so two isolates
// share the bucket and a restart cannot reset it. The limiter fails closed if the counter cannot
// be written.
const INVITATION_RATE_LIMIT = 120;
const USER_INVITATION_RATE_LIMIT = 30;

async function enforceInvitationRateLimit(studyId: string) {
  const result = await checkSubjectRateLimit(`study-invite:${studyId}`, INVITATION_RATE_LIMIT);
  if (!result.allowed) throw new StudyError('Invitation rate limit reached; try again later', 429);
}

async function enforceUserInvitationRateLimit(userId: string) {
  const result = await checkSubjectRateLimit(`study-invite-user:${userId}`, USER_INVITATION_RATE_LIMIT);
  if (!result.allowed) throw new StudyError('Invitation rate limit reached; try again later', 429);
}

/** Compatibility hook for tests that used the old in-process buckets; counts are now durable. */
export function resetInvitationRateLimits() {}
export function protocolHash(protocol: unknown) {
  if (typeof protocol === 'object' && protocol !== null && (protocol as { schemaVersion?: string }).schemaVersion === 'datalyst.study.v2') return createHash('sha256').update(canonicalJson(protocol)).digest('hex');
  return createHash('sha256').update(JSON.stringify({ protocol, participationDisclosure })).digest('hex');
}

// Never reinterpret consent collected under an older data disclosure. Protocols
// are immutable: create a new study and obtain fresh consent instead.
function currentProtocol(study: { protocol: unknown; protocolHash: string }) {
  const protocol = (study.protocol as { schemaVersion?: string }).schemaVersion === 'datalyst.study.v2' ? studyProtocolV2Schema.parse(study.protocol) : studyProtocolSchema.parse(study.protocol);
  if (study.protocolHash !== protocolHash(protocol)) throw new StudyError('Study disclosure has changed; create a new study and obtain fresh consent', 409);
  return protocol;
}

function v2Protocol(study: { protocol: unknown; protocolHash: string }): StudyProtocolV2 {
  const protocol = studyProtocolV2Schema.parse(study.protocol);
  if (study.protocolHash !== protocolHash(protocol)) throw new StudyError('Study disclosure has changed; create a new study and obtain fresh consent', 409);
  return protocol;
}

async function member(tx: Tx, studyId: string, userId: string, ownerOnly = false) {
  const found = await tx.studyMember.findUnique({ where: { studyId_userId: { studyId, userId } } });
  assertStudyMember(found, ownerOnly);
  return found!;
}

// Lock the study for consent, withdrawal, and exports so a fresh export cannot race revocation.
async function locked<T>(studyId: string, action: (tx: Tx) => Promise<T>) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "Study" WHERE "id" = ${studyId} FOR UPDATE`;
    return action(tx);
  }, { timeout: 20000 });
}

export async function listStudies(userId: string) {
  const [researcher, participant] = await Promise.all([
    prisma.study.findMany({ where: { members: { some: { userId } } }, select: { id: true, name: true, status: true }, orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.studyParticipant.findMany({ where: { userId }, select: { withdrawnAt: true, study: { select: { id: true, name: true, status: true } } }, take: 100 }),
  ]);
  return { researcher, participant };
}

export async function createStudy(userId: string, name: string, rawProtocol: unknown) {
  const isV2 = (rawProtocol as { schemaVersion?: unknown } | null)?.schemaVersion === 'datalyst.study.v2';
  const protocol = isV2 ? studyProtocolV2Schema.parse(rawProtocol) : studyProtocolSchema.parse(rawProtocol);
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
  if (protocol.startDate < studyCalendarDay(new Date(), owner.timezone)) throw new StudyError('Start date must be today or later');
  return prisma.study.create({ data: { name, protocol, protocolHash: protocolHash(protocol), protocolVersion: isV2 ? 2 : 1, joinCode: randomBytes(18).toString('hex'), members: { create: { userId, role: 'OWNER' } } }, select: { id: true, name: true, status: true, protocolVersion: true } });
}

export async function changeStudy(userId: string, studyId: string, action: 'recruit' | 'close') {
  return locked(studyId, async tx => {
    await member(tx, studyId, userId, true);
    const study = await tx.study.findUniqueOrThrow({ where: { id: studyId } });
    if ((action === 'recruit' && study.status !== 'DRAFT') || (action === 'close' && study.status !== 'RECRUITING')) throw new StudyError('Invalid study status transition', 409);
    if (action === 'recruit') {
      const owner = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
      if (studyProtocolSchema.parse(study.protocol).startDate < studyCalendarDay(new Date(), owner.timezone)) throw new StudyError('Start date has passed; create a new protocol');
    }
    return tx.study.update({ where: { id: studyId }, data: { status: action === 'recruit' ? 'RECRUITING' : 'CLOSED' }, select: { id: true, status: true } });
  });
}

export type StudyMemberRole = 'SPONSOR' | 'COORDINATOR' | 'ANALYST' | 'REVIEWER';
export const grantableStudyRoles = ['SPONSOR', 'COORDINATOR', 'ANALYST', 'REVIEWER'] as const;

export async function addStudyMember(userId: string, studyId: string, analystId: string, action: 'grant' | 'revoke' = 'grant', role: StudyMemberRole = 'ANALYST') {
  return locked(studyId, async tx => {
    const membership = await member(tx, studyId, userId);
    if (!canStudy(membership.role as StudyActor, 'manageRoles')) throw new StudyError('You cannot manage study roles', 403);
    if (action === 'revoke') {
      // An owner cannot be removed through this path; ownership transfer is a separate decision.
      await tx.studyMember.deleteMany({ where: { studyId, userId: analystId, role: { not: 'OWNER' } } });
      return { ok: true };
    }
    if (!grantableStudyRoles.includes(role as typeof grantableStudyRoles[number])) throw new StudyError('Invalid study role', 400);
    if (!await tx.user.findUnique({ where: { id: analystId }, select: { id: true } })) throw new StudyError('Researcher account not found', 404);
    const existing = await tx.studyMember.findUnique({ where: { studyId_userId: { studyId, userId: analystId } }, select: { role: true } });
    if (existing?.role === 'OWNER') throw new StudyError('The study owner role cannot be changed', 409);
    await tx.studyMember.upsert({ where: { studyId_userId: { studyId, userId: analystId } }, create: { studyId, userId: analystId, role }, update: { role } });
    return { ok: true, role };
  });
}

export async function assignStudyTeam(userId: string, studyId: string, sponsorId: string, coordinatorId: string) {
  if (sponsorId === coordinatorId) throw new StudyError('Sponsor and coordinator must be different accounts', 400);
  return locked(studyId, async tx => {
    const membership = await member(tx, studyId, userId);
    if (!canStudy(membership.role as StudyActor, 'manageRoles')) throw new StudyError('You cannot manage study roles', 403);
    const accounts = await tx.user.findMany({ where: { id: { in: [sponsorId, coordinatorId] } }, select: { id: true } });
    if (accounts.length !== 2) throw new StudyError('Researcher account not found', 404);
    for (const [memberId, role] of [[sponsorId, 'SPONSOR'], [coordinatorId, 'COORDINATOR']] as const) {
      const existing = await tx.studyMember.findUnique({ where: { studyId_userId: { studyId, userId: memberId } }, select: { role: true } });
      if (existing?.role === 'OWNER') throw new StudyError('The study owner role cannot be changed', 409);
      await tx.studyMember.upsert({ where: { studyId_userId: { studyId, userId: memberId } }, create: { studyId, userId: memberId, role }, update: { role } });
    }
    return { ok: true };
  });
}

export async function inviteInfo(code: string) {
  if (!/^[a-f0-9]{36}$/.test(code)) throw new StudyError('Invitation not found', 404);
  const study = await prisma.study.findUnique({ where: { joinCode: code }, select: { id: true, name: true, protocol: true, protocolHash: true, status: true, commitment: true, sponsorApprovedAt: true, pausedAt: true } });
  if (!study || study.status !== 'RECRUITING') throw new StudyError('Invitation not available', 404);
  await enforceInvitationRateLimit(study.id);
  const protocol = currentProtocol(study);
  if (protocol.schemaVersion === 'datalyst.study.v2' && (!study.commitment || !study.sponsorApprovedAt || study.pausedAt)) throw new StudyError('Invitation not available', 404);
  return { id: study.id, name: study.name, protocol: study.protocol, protocolHash: study.protocolHash, lockCommitment: study.commitment, consentVersion: protocol.schemaVersion === 'datalyst.study.v2' ? protocol.consent.version : null, participationDisclosure };
}

export type V2JoinInput = StudyJoinV2;
type V1JoinInput = { protocolHash: string; accepted: true };

export async function joinStudy(userId: string, code: string, hashOrInput: string | V1JoinInput | V2JoinInput, accepted = false) {
  await enforceUserInvitationRateLimit(userId);
  const invitation = await inviteInfo(code);
  if ((invitation.protocol as { schemaVersion?: string }).schemaVersion === 'datalyst.study.v2') {
    // A v2 study needs the full consent payload; never synthesize one from a bare hash.
    if (typeof hashOrInput === 'string' || !('lockCommitment' in hashOrInput)) {
      throw new StudyError('This study requires a full v2 consent payload', 400);
    }
    return joinV2(userId, invitation.id, studyJoinV2Schema.parse(hashOrInput));
  }
  if (typeof hashOrInput !== 'string') throw new StudyError('This study uses the v1 consent flow', 400);
  const hash = hashOrInput;
  const isPro = await isProUser(userId);
  const joined = await locked(invitation.id, async tx => {
    const study = await tx.study.findUniqueOrThrow({ where: { id: invitation.id } });
    if (study.status !== 'RECRUITING') throw new StudyError('Recruitment is closed', 409);
    assertConsent(study.protocolHash, hash, accepted);
    const parsed = currentProtocol(study);
    if (parsed.schemaVersion !== 'datalyst.study.v1') throw new StudyError('Study protocol version mismatch', 409);
    const protocol = parsed;
    const participantUser = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
    if (protocol.startDate < studyCalendarDay(new Date(), participantUser.timezone)) throw new StudyError('Study already started', 409);
    const existing = await tx.studyParticipant.findUnique({ where: { studyId_userId: { studyId: study.id, userId } } });
    if (existing) {
      if (existing.withdrawnAt) throw new StudyError('Participation was withdrawn; this invitation cannot re-enroll you', 409);
      return { id: study.id, experimentId: existing.experimentId };
    }
    if (await tx.studyParticipant.count({ where: { studyId: study.id } }) >= 200) throw new StudyError('Pilot study capacity reached', 409);
    await assertTrackerCapacity(tx, userId, { adding: 2, isPro });
    await assertExperimentCapacity(tx, userId, { isPro });
    const independent = await tx.habit.create({ data: { userId, name: `${study.name}: ${protocol.intervention.name}`, description: `A: ${protocol.intervention.a}\nB: ${protocol.intervention.b}`, scheduleType: 'DAILY', subvariables: { create: { name: 'Followed assignment', type: 'BOOLEAN' } } }, include: { subvariables: true } });
    const dependent = await tx.habit.create({ data: { userId, name: `${study.name}: ${protocol.outcome.name}`, description: `Study outcome in ${protocol.outcome.unit}. Only numeric study-day values are shared.`, scheduleType: 'DAILY', subvariables: { create: { name: protocol.outcome.name, type: 'NUMERIC', unit: protocol.outcome.unit, metadata: JSON.stringify({ min: protocol.outcome.min, max: protocol.outcome.max }) } } }, include: { subvariables: true } });
    const schedule = generateBlockedSchedule(protocol.startDate, protocol.durationDays, 4, 0, randomBytes(4).readUInt32LE(0), ['A', 'B']);
    const experiment = await tx.experiment.create({ data: { userId, name: study.name, hypothesis: protocol.hypothesis, independentId: independent.id, dependentId: dependent.id, type: 'RANDOMIZED', status: 'PLANNING', startDate: protocol.startDate, endDate: endDate(protocol), washoutPeriod: 0, analysisParams: JSON.stringify({ studyProtocolHash: study.protocolHash, analysis: protocol.analysis }), conditions: JSON.stringify([{ label: 'A', name: protocol.intervention.a }, { label: 'B', name: protocol.intervention.b }]), assignments: { create: schedule.assignments } } });
    await updateExperimentInTransaction(tx, experiment.id, userId, { status: 'ACTIVE' }, { dependentSubvariableId: dependent.subvariables[0].id, independentSubvariableId: independent.subvariables[0].id });
    await tx.studyParticipant.create({ data: { userId, studyId: study.id, pseudonym: `P-${randomBytes(10).toString('hex')}`, experimentId: experiment.id, assignments: schedule.assignments, outcomeHabitId: dependent.id, outcomeVariableId: dependent.subvariables[0].id, interventionHabitId: independent.id, consent: { create: { protocolHash: hash, consentText: `${protocol.consentText}\n\n${participationDisclosure}` } } } });
    return { id: study.id, experimentId: experiment.id };
  });
  // Snapshot creation is atomic with consent/enrollment; signing runs after commit.
  await issueAttestation(joined.experimentId, userId, 'PREREG');
  return joined;
}

async function joinV2(userId: string, studyId: string, input: V2JoinInput) {
  const isPro = await isProUser(userId);
  return locked(studyId, async tx => {
    const study = await tx.study.findUniqueOrThrow({ where: { id: studyId } });
    const protocol = v2Protocol(study);
    if (study.status !== 'RECRUITING' || study.pausedAt) throw new StudyError('Study is not accepting enrolment', 409);
    if (!study.sponsorApprovedAt || !study.commitment || input.lockCommitment !== study.commitment) throw new StudyError('The locked study publication is not approved', 409);
    const lock = await tx.studyReceipt.findFirst({ where: { studyId, kind: 'lock', state: 'FINAL' }, select: { id: true, record: true } });
    if (!lock) throw new StudyError('The study lock is not final', 409);
    // The final published lock must commit to this exact protocol and consent text.
    const published = lock.record as { protocolHash?: unknown; consentHashes?: Record<string, unknown> };
    const expectedLockHashes: Record<string, string> = {
      en: createHash('sha256').update(protocol.consent.texts.en).digest('hex'),
      ...(protocol.consent.texts['pt-BR'] ? { 'pt-BR': createHash('sha256').update(protocol.consent.texts['pt-BR']).digest('hex') } : {}),
    };
    if (published.protocolHash !== study.protocolHash || Object.entries(expectedLockHashes).some(([code, digest]) => published.consentHashes?.[code] !== digest)) {
      throw new StudyError('The published study lock does not match this protocol and consent', 409);
    }
    if (!input.accepted || input.protocolHash !== study.protocolHash || input.consentVersion !== protocol.consent.version) throw new StudyError('Review and accept the current protocol and data disclosure', 409);
    const locale = input.locale === 'pt-BR' ? 'pt-BR' : 'en';
    const consentText = protocol.consent.texts[locale] ?? protocol.consent.texts.en;
    const expectedConsentHash = createHash('sha256').update(consentText.normalize('NFC')).digest('hex');
    if (input.consentHash !== expectedConsentHash) throw new StudyError('Consent text is out of date', 409);
    if (input.eligibilityAnswers.length !== protocol.eligibility.questions.length || protocol.eligibility.questions.some((question, index) => input.eligibilityAnswers[index] !== question.qualifyingAnswer)) throw new StudyError('Eligibility requirements are not met', 409);
    const participantUser = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
    if (protocol.startDate < studyCalendarDay(new Date(), participantUser.timezone)) throw new StudyError('Study already started', 409);
    const existing = await tx.studyParticipant.findUnique({ where: { studyId_userId: { studyId, userId } } });
    if (existing) {
      if (existing.withdrawnAt) throw new StudyError('Participation was withdrawn; this invitation cannot re-enroll you', 409);
      return { id: study.id, experimentId: existing.experimentId, enrolmentIndex: existing.enrolmentIndex };
    }
    // Only studies still collecting count: REPORTED or STOPPED work is finished and must not block a new join.
    const active = await tx.studyParticipant.count({ where: { userId, withdrawnAt: null, study: { protocolVersion: 2, status: { in: ['RECRUITING', 'COLLECTING'] } } } });
    if (active >= protocol.eligibility.maxConcurrentStudies) throw new StudyError('You have reached the maximum number of concurrent studies', 409);
    const enrolled = await tx.studyParticipant.count({ where: { studyId } });
    if (enrolled >= protocol.analysis.targetSampleSize || enrolled >= 200) throw new StudyError('Study capacity reached', 409);
    const seed = study.allocationSeed;
    if (!seed) throw new StudyError('Study allocation is not ready', 409);
    const assignments = allocateV2(seed, enrolled, protocol);
    await assertTrackerCapacity(tx, userId, { adding: 2, isPro });
    await assertExperimentCapacity(tx, userId, { isPro });
    const independent = await tx.habit.create({ data: { userId, name: `${study.name}: ${protocol.intervention.name}`, description: `A: ${protocol.intervention.a}\nB: ${protocol.intervention.b}`, scheduleType: 'DAILY', subvariables: { create: { name: 'Followed assignment', type: 'BOOLEAN' } } }, include: { subvariables: true } });
    const dependent = await tx.habit.create({ data: { userId, name: `${study.name}: ${protocol.outcome.name}`, description: `Study outcome in ${protocol.outcome.unit}. Only numeric study-day values are shared.`, scheduleType: 'DAILY', subvariables: { create: { name: protocol.outcome.name, type: 'NUMERIC', unit: protocol.outcome.unit, metadata: JSON.stringify({ min: protocol.outcome.min, max: protocol.outcome.max }) } } }, include: { subvariables: true } });
    const experimentAssignments = assignments.map((assignment, index) => ({ ...assignment, blockIndex: protocol.design.type === 'parallel-two-arm' ? Math.floor(enrolled / 4) : Math.floor(index / (protocol.design.type === 'within-person-blocks' ? protocol.design.blockSize : 4)), isWashout: false }));
    const experiment = await tx.experiment.create({ data: { userId, name: study.name, hypothesis: protocol.hypothesis, independentId: independent.id, dependentId: dependent.id, type: 'RANDOMIZED', status: 'PLANNING', startDate: protocol.startDate, endDate: endDate(protocol as never), washoutPeriod: 0, analysisParams: JSON.stringify({ studyProtocolHash: study.protocolHash, analysis: protocol.analysis.primary }), conditions: JSON.stringify([{ label: 'A', name: protocol.intervention.a }, { label: 'B', name: protocol.intervention.b }]), assignments: { create: experimentAssignments } } });
    await updateExperimentInTransaction(tx, experiment.id, userId, { status: 'ACTIVE' }, { dependentSubvariableId: dependent.subvariables[0].id, independentSubvariableId: independent.subvariables[0].id });
    const participant = await tx.studyParticipant.create({ data: { userId, studyId, pseudonym: `P-${randomBytes(10).toString('hex')}`, enrolmentIndex: enrolled, experimentId: experiment.id, assignments, outcomeHabitId: dependent.id, outcomeVariableId: dependent.subvariables[0].id, interventionHabitId: independent.id, consent: { create: { protocolHash: input.protocolHash, consentText: `${consentText}\n\n${participationDisclosure}`, lockCommitment: input.lockCommitment, consentVersion: input.consentVersion, locale, consentHash: input.consentHash, eligibilityAnswers: input.eligibilityAnswers } } } });
    await appendAuditEvent(tx, { studyId, type: 'ENROLLED', actorRole: 'PARTICIPANT', actorRef: userId, payload: { enrolmentIndex: enrolled } });
    return { id: study.id, experimentId: participant.experimentId, enrolmentIndex: enrolled };
  });
}

export async function withdraw(userId: string, studyId: string, reason?: WithdrawalReason | null) {
  if (reason !== undefined && reason !== null && !withdrawalReasons.includes(reason)) throw new StudyError('Invalid withdrawal reason', 400);
  return locked(studyId, async tx => {
    const participant = await tx.studyParticipant.findUnique({ where: { studyId_userId: { studyId, userId } } });
    if (!participant) throw new StudyError('Participation not found', 404);
    if (!participant.withdrawnAt) {
      await tx.studyParticipant.update({ where: { id: participant.id }, data: { withdrawnAt: new Date(), ...(reason !== undefined ? { withdrawalReason: reason } : {}) } });
      await tx.experiment.updateMany({ where: { id: participant.experimentId, userId }, data: { status: 'ARCHIVED' } });
      await tx.habit.updateMany({ where: { id: { in: [participant.outcomeHabitId, participant.interventionHabitId] }, userId }, data: { archived: true } });
      // Every withdrawal is audited; the reason is optional but its absence is explicit.
      await appendAuditEvent(tx, { studyId, type: 'WITHDRAWN', actorRole: 'PARTICIPANT', actorRef: userId, payload: { reason: reason ?? null } });
      // A4: refresh or invalidate a pending draft report at withdrawal time, not when an export runs.
      await onParticipantWithdrawal(tx, studyId);
    }
    return { withdrawn: true };
  });
}

export async function participantView(userId: string, studyId: string) {
  const participant = await prisma.studyParticipant.findUnique({ where: { studyId_userId: { studyId, userId } }, include: { study: true, consent: true, user: { select: { timezone: true } } } });
  if (!participant) throw new StudyError('Participation not found', 404);
  const assignments = Array.isArray(participant.assignments) ? participant.assignments : [];
  const schedule = participant.withdrawnAt ? [] : assignments;
  return { name: participant.study.name, protocol: participant.study.protocol, withdrawnAt: participant.withdrawnAt, experimentId: participant.experimentId, today: studyCalendarDay(new Date(), participant.user.timezone), scheduledDays: assignments.length, schedule, consent: participant.consent && { acceptedAt: participant.consent.acceptedAt, protocolHash: participant.consent.protocolHash, text: participant.consent.consentText } };
}

async function evidence(tx: Tx, studyId: string, userId: string) {
  const membership = await member(tx, studyId, userId);
  const study = await tx.study.findUniqueOrThrow({ where: { id: studyId } });
  const parsed = currentProtocol(study);
  if (parsed.schemaVersion !== 'datalyst.study.v1') throw new StudyError('Evidence export for v2 studies is handled by the research host', 409);
  const protocol = parsed;
  const participants = await tx.studyParticipant.findMany({ where: { studyId, withdrawnAt: null }, include: { consent: true, user: { select: { timezone: true } } } });
  const rows: StudyRow[] = [];
  const summaries: { participant: string; observedDays: number; expectedDays: number }[] = [];
  let invalidDays = 0;
  for (const participant of participants) {
    if (!canShareParticipant(participant, study.protocolHash)) continue;
    const assignments = participant.assignments as { date: string; condition: string }[];
    const assignmentMap = new Map(assignments.map(item => [item.date, item.condition]));
    const entries = await tx.habitEntry.findMany({ where: { habitId: participant.outcomeHabitId, userId: participant.userId, logicalDate: { gte: new Date(`${protocol.startDate}T00:00:00Z`), lt: new Date(new Date(`${endDate(protocol)}T00:00:00Z`).getTime() + 86400000) } }, select: { logicalDate: true, subvariableEntries: { where: { subvariableId: participant.outcomeVariableId }, select: { numericValue: true } } } });
    // A duplicate day is excluded rather than silently choosing or averaging an entry.
    const days = new Map<string, typeof entries>();
    for (const entry of entries) { const date = entry.logicalDate.toISOString().slice(0, 10); days.set(date, [...(days.get(date) ?? []), entry]); }
    let observedDays = 0;
    const timezone = participant.user?.timezone ?? 'UTC';
    const consentDay = studyCalendarDay(participant.consent!.acceptedAt, timezone);
    const today = studyCalendarDay(new Date(), timezone);
    for (const [date, values] of days) {
      const condition = assignmentMap.get(date);
      const value = values[0].subvariableEntries[0]?.numericValue;
      if (values.length !== 1 || !Number.isFinite(value) || value < protocol.outcome.min || value > protocol.outcome.max || !['A', 'B'].includes(condition ?? '') || date < consentDay || date > today) { invalidDays++; continue; }
      rows.push({ participant: participant.pseudonym, day: Math.round((new Date(`${date}T00:00:00Z`).getTime() - new Date(`${protocol.startDate}T00:00:00Z`).getTime()) / 86400000) + 1, condition: condition as 'A' | 'B', value });
      observedDays++;
    }
    summaries.push({ participant: participant.pseudonym, observedDays, expectedDays: protocol.durationDays });
  }
  rows.sort((a, b) => a.participant.localeCompare(b.participant) || a.day - b.day);
  const { effects, excluded } = participantEffects(rows);
  return { schemaVersion: 'datalyst.evidence.v1', study: { id: study.id, name: study.name, status: study.status, protocol, protocolHash: study.protocolHash }, role: membership.role, joinCode: membership.role === 'OWNER' ? study.joinCode : undefined, generatedAt: new Date().toISOString(), participants: summaries, rows, effects, excluded, invalidDays, metaAnalysis: randomEffectsMetaAnalysis(effects), limitations: analysisLimitations, codebook: { participant: 'Random per-study identifier; pseudonymous, not anonymous', day: 'One-based protocol day (no calendar date)', condition: 'Assigned randomized condition A or B; intention-to-treat, not adherence filtered', value: `Numeric ${protocol.outcome.name}, ${protocol.outcome.unit}; B minus A effect`, missingness: 'No imputation; duplicate, invalid, out-of-range, future and unconsented days excluded', withdrawal: 'All withdrawn participants excluded at time of export', analysis: analysisLimitations } };
}

export async function studyEvidence(userId: string, studyId: string) {
  return locked(studyId, tx => evidence(tx, studyId, userId));
}
