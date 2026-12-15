'use client';

import { cn } from '@/lib/utils';
import { useT } from '@/i18n/client';

/** One status vocabulary for the study list and the study page. */
export const studyStatusKeys: Record<string, string> = {
  DRAFT: 'statusDraft', AWAITING_APPROVAL: 'statusAwaiting', PUBLISHING: 'statusPublishing',
  LOCKED: 'statusLocked', RECRUITING: 'statusRecruiting', COLLECTING: 'statusCollecting',
  ANALYSIS: 'statusAnalysis', REPORTED: 'statusReported', STOPPED: 'statusStopped',
  NEEDS_ATTENTION: 'statusNeedsAttention', CLOSED: 'statusClosed',
};

/** Same chip the Lab and medications screens use: a rounded tint of the tone that carries the meaning. */
const tones: Record<string, string> = {
  DRAFT: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)]',
  AWAITING_APPROVAL: 'bg-[var(--color-amber)]/15 text-[var(--color-amber)]',
  PUBLISHING: 'bg-[var(--color-amber)]/15 text-[var(--color-amber)]',
  ANALYSIS: 'bg-[var(--color-amber)]/15 text-[var(--color-amber)]',
  NEEDS_ATTENTION: 'bg-[var(--color-coral)]/15 text-[var(--color-coral)]',
  STOPPED: 'bg-[var(--color-coral)]/15 text-[var(--color-coral)]',
  LOCKED: 'bg-[var(--color-violet)]/15 text-[var(--color-violet)]',
  RECRUITING: 'bg-[var(--color-teal)]/15 text-[var(--color-teal)]',
  COLLECTING: 'bg-[var(--color-teal)]/15 text-[var(--color-teal)]',
  REPORTED: 'bg-[var(--color-teal)]/15 text-[var(--color-teal)]',
  CLOSED: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)]',
};

export function StudyStatusBadge({ status, className }: { status: string; className?: string }) {
  const t = useT();
  const key = studyStatusKeys[status];
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold', tones[status] ?? tones.DRAFT, className)}>
      {key ? t(`studiesSetup.${key}`) : status}
    </span>
  );
}
