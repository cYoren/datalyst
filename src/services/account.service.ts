import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

/** Remove researcher-owned protocols as well as FK-owned personal records. */
export async function deleteAccountRecords(userId: string) {
    await prisma.$transaction(async tx => {
        await tx.study.deleteMany({ where: { members: { some: { userId, role: 'OWNER' } } } });
        // Audit events in other people's studies keep their hash chain; only the raw account reference goes.
        await tx.studyAuditEvent.updateMany({ where: { actorRef: userId }, data: { actorRef: null } });
        await tx.study.updateMany({ where: { sponsorApprovedBy: userId }, data: { sponsorApprovedBy: null } });
        // Frozen rows in other people's studies go like a withdrawal: rows and nonce deleted, digest kept.
        const participations = await tx.studyParticipant.findMany({ where: { userId }, select: { studyId: true, pseudonym: true } });
        if (participations.length) await tx.studyFreeze.updateMany({ where: { OR: participations }, data: { rows: Prisma.DbNull, rowNonce: null } });
        await tx.user.delete({ where: { id: userId } });
    });
}
