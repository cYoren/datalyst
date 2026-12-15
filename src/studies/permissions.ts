export type StudyActor = 'OWNER' | 'SPONSOR' | 'COORDINATOR' | 'ANALYST' | 'REVIEWER' | 'OPERATOR' | 'PARTICIPANT';
export type StudyAction = 'editDraft' | 'requestLock' | 'approveLock' | 'approveReport' | 'recordDeviation' | 'openEnrolment' | 'closeEnrolment' | 'closeCollection' | 'draftReport' | 'manageRoles' | 'preview' | 'readProgress' | 'readEvidence' | 'reviewerExport' | 'approveMainnet' | 'pausePublication' | 'resolveReceipt' | 'join' | 'consent' | 'checkIn' | 'withdraw' | 'stop';

const permissions: Record<StudyActor, readonly StudyAction[]> = {
  OWNER: ['editDraft', 'requestLock', 'recordDeviation', 'closeEnrolment', 'closeCollection', 'draftReport', 'manageRoles', 'preview', 'readProgress', 'readEvidence', 'reviewerExport', 'stop'],
  SPONSOR: ['approveLock', 'approveReport', 'preview', 'readProgress', 'readEvidence', 'reviewerExport'],
  COORDINATOR: ['preview', 'openEnrolment', 'closeEnrolment', 'recordDeviation', 'readProgress'],
  ANALYST: ['readEvidence', 'reviewerExport'],
  REVIEWER: ['reviewerExport'],
  OPERATOR: ['approveMainnet', 'pausePublication', 'resolveReceipt', 'readProgress'],
  PARTICIPANT: ['join', 'consent', 'checkIn', 'withdraw'],
};

/** Membership is not participation; caller must resolve current role and study state. */
export function canStudy(actor: StudyActor, action: StudyAction, collectionClosed = false): boolean {
  if (action === 'reviewerExport' && !collectionClosed) return false;
  return permissions[actor]?.includes(action) ?? false;
}
