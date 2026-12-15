import 'server-only';
import { cache } from 'react';
import { prisma } from '@/lib/prisma';

export const publicStudyReport = cache(async (uid: string) => {
  const receipt = await prisma.studyReceipt.findFirst({
    where: { uid, kind: { in: ['report', 'stop'] }, state: 'FINAL' },
    orderBy: { finalAt: 'desc' },
    select: { uid: true, kind: true, commitment: true, record: true, finalAt: true, study: { select: { name: true, purgedAt: true } } },
  });
  if (!receipt) return null;
  if (receipt.study.purgedAt) return { purged: true as const, name: receipt.study.name };
  return { purged: false as const, ...receipt, finalAt: receipt.finalAt?.toISOString() ?? null };
});
