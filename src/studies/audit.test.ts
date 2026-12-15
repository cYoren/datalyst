// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { actorDigest } from './records';
import { appendAuditEvent, verifyAuditEvent } from './audit';

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  study: { findUniqueOrThrow: vi.fn(), update: vi.fn() },
  studyAuditEvent: { findFirst: vi.fn(), create: vi.fn() },
}));

describe('study audit chain', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.study.findUniqueOrThrow.mockResolvedValue({ studyAuditKey: Buffer.alloc(32, 7) });
    db.studyAuditEvent.findFirst.mockResolvedValue(null);
    db.studyAuditEvent.create.mockImplementation(async ({ data }: { data: unknown }) => data);
  });

  it('starts at genesis and keeps actorRef outside the hashed event', async () => {
    const first = await appendAuditEvent(db as never, { studyId: 'study', type: 'LOCK_REQUESTED', actorRole: 'OWNER', actorRef: 'user-a', payload: { safe: true } });
    expect(first.seq).toBe(1);
    expect(first.prevHash).toBe('00'.repeat(32));
    expect(first.actorRef).toBe('user-a');
    expect(verifyAuditEvent(first.prevHash, first)).toBe(true);
    expect(verifyAuditEvent(first.prevHash, { ...first, actorRef: 'different-user' })).toBe(true);
  });

  it('links the next event to the preceding hash', async () => {
    db.studyAuditEvent.findFirst.mockResolvedValue({ seq: 1, hash: 'ab'.repeat(32) });
    const second = await appendAuditEvent(db as never, { studyId: 'study', type: 'ENROLLED', actorRole: 'PARTICIPANT', actorRef: 'user-b' });
    expect(second.seq).toBe(2);
    expect(second.prevHash).toBe('ab'.repeat(32));
  });

  it('requires a key id for agent events', async () => {
    await expect(appendAuditEvent(db as never, { studyId: 'study', type: 'ENROLLED', actorRole: 'PARTICIPANT', actorKind: 'agent' })).rejects.toThrow('API key id');
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });

  it('keeps restricted deviation text outside the hash', async () => {
    const event = await appendAuditEvent(db as never, { studyId: 'study', type: 'DEVIATION_RECORDED', actorRole: 'OWNER', actorRef: 'user-a', restrictedText: 'private note', payload: { code: 'other' } });
    expect(event.restrictedText).toBe('private note');
    expect(verifyAuditEvent(event.prevHash, event)).toBe(true);
    expect(verifyAuditEvent(event.prevHash, { ...event, restrictedText: 'tampered' })).toBe(true);
  });
  it('detects tampered payloads and actor kinds', async () => {
    const event = await appendAuditEvent(db as never, { studyId: 'study', type: 'DEVIATION_RECORDED', actorRole: 'OWNER', actorRef: 'user-a', payload: { code: 'other' } });
    expect(verifyAuditEvent(event.prevHash, { ...event, payload: { code: 'protocol-violation' } })).toBe(false);
    expect(verifyAuditEvent(event.prevHash, { ...event, actorKind: 'agent' })).toBe(false);
  });

  it('derives actor digests from the per-study key', () => {
    expect(actorDigest(Buffer.alloc(32, 7), 'user-a')).not.toBe(actorDigest(Buffer.alloc(32, 7), 'user-b'));
  });
});
