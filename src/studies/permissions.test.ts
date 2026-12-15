import { describe, expect, it } from 'vitest';
import { canStudy } from './permissions';
import { studyChain, STUDY_SCHEMA_UIDS } from '@/lib/crypto/study-chain';

describe('study roles', () => {
  it('enforces every role and action combination', () => {
    const matrix = {
      OWNER: ['editDraft', 'requestLock', 'recordDeviation', 'closeEnrolment', 'closeCollection', 'draftReport', 'manageRoles', 'preview', 'readProgress', 'readEvidence', 'reviewerExport', 'stop'],
      SPONSOR: ['approveLock', 'approveReport', 'preview', 'readProgress', 'readEvidence', 'reviewerExport'],
      COORDINATOR: ['preview', 'openEnrolment', 'closeEnrolment', 'recordDeviation', 'readProgress'],
      ANALYST: ['readEvidence', 'reviewerExport'], REVIEWER: ['reviewerExport'],
      OPERATOR: ['approveMainnet', 'pausePublication', 'resolveReceipt', 'readProgress'],
      PARTICIPANT: ['join', 'consent', 'checkIn', 'withdraw'],
    } as const;
    const actions = [...new Set(Object.values(matrix).flat())];
    for (const role of Object.keys(matrix) as Array<keyof typeof matrix>) {
      for (const action of actions) {
        expect(canStudy(role, action, true), `${role} ${action}`).toBe((matrix[role] as readonly string[]).includes(action));
        if (action === 'reviewerExport') expect(canStudy(role, action, false)).toBe(false);
      }
    }
  });
  it('limits exports to eligible roles after collection', () => {
    for (const role of ['OWNER', 'SPONSOR', 'ANALYST', 'REVIEWER'] as const) {
      expect(canStudy(role, 'reviewerExport')).toBe(false);
      expect(canStudy(role, 'reviewerExport', true)).toBe(true);
    }
    expect(canStudy('COORDINATOR', 'reviewerExport', true)).toBe(false);
    expect(canStudy('PARTICIPANT', 'readEvidence', true)).toBe(false);
  });
  it('separates sponsor, operator and participant actions', () => {
    expect(canStudy('SPONSOR', 'approveLock')).toBe(true);
    expect(canStudy('OWNER', 'approveLock')).toBe(false);
    expect(canStudy('OPERATOR', 'approveMainnet')).toBe(true);
    expect(canStudy('PARTICIPANT', 'withdraw')).toBe(true);
  });
  it('pins chain defaults and distinct schemas', () => {
    expect(studyChain('base-sepolia').chainId).toBe(84532);
    expect(studyChain('base').chainId).toBe(8453);
    expect(() => studyChain('unknown')).toThrow();
    expect(new Set(Object.values(STUDY_SCHEMA_UIDS)).size).toBe(3);
  });
});
