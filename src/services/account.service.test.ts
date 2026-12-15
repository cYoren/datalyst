import { expect, it, vi } from 'vitest';
const db = vi.hoisted(() => ({ study: { deleteMany: vi.fn(), updateMany: vi.fn() }, studyAuditEvent: { updateMany: vi.fn() }, studyParticipant: { findMany: vi.fn(async () => [{ studyId: 'other-study', pseudonym: 'P-1' }]) }, studyFreeze: { updateMany: vi.fn() }, user: { delete: vi.fn() } }));
vi.mock('@/lib/prisma', () => ({ prisma: { $transaction: (run: (tx: typeof db) => Promise<void>) => run(db) } }));
import { deleteAccountRecords } from './account.service';

it('deletes only studies owned by the deleting user before cascading personal records', async () => {
    await deleteAccountRecords('deleting-user');
    expect(db.study.deleteMany).toHaveBeenCalledWith({ where: { members: { some: { userId: 'deleting-user', role: 'OWNER' } } } });
    expect(db.user.delete).toHaveBeenCalledWith({ where: { id: 'deleting-user' } });
    expect(db.study.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(db.user.delete.mock.invocationCallOrder[0]);
});

it('clears raw audit actor references before deleting the account', async () => {
    await deleteAccountRecords('deleting-user');
    expect(db.studyAuditEvent.updateMany).toHaveBeenCalledWith({ where: { actorRef: 'deleting-user' }, data: { actorRef: null } });
    expect(db.studyAuditEvent.updateMany.mock.invocationCallOrder.at(-1)).toBeLessThan(db.user.delete.mock.invocationCallOrder.at(-1)!);
});

it('clears sponsor approver ids on surviving studies before deleting the account', async () => {
    await deleteAccountRecords('deleting-user');
    expect(db.study.updateMany).toHaveBeenCalledWith({ where: { sponsorApprovedBy: 'deleting-user' }, data: { sponsorApprovedBy: null } });
    expect(db.study.updateMany.mock.invocationCallOrder.at(-1)).toBeLessThan(db.user.delete.mock.invocationCallOrder.at(-1)!);
});

it('deletes frozen rows and nonces in other studies, keeping digests, before deleting the account', async () => {
    await deleteAccountRecords('deleting-user');
    expect(db.studyParticipant.findMany).toHaveBeenCalledWith({ where: { userId: 'deleting-user' }, select: { studyId: true, pseudonym: true } });
    const [{ where, data }] = db.studyFreeze.updateMany.mock.calls.at(-1) as unknown as [{ where: unknown; data: Record<string, unknown> }];
    expect(where).toEqual({ OR: [{ studyId: 'other-study', pseudonym: 'P-1' }] });
    expect(data.rowNonce).toBeNull();
    expect(Object.keys(data).sort()).toEqual(['rowNonce', 'rows']);
    expect(db.studyFreeze.updateMany.mock.invocationCallOrder.at(-1)).toBeLessThan(db.user.delete.mock.invocationCallOrder.at(-1)!);
});
