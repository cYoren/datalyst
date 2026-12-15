'use client';

import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { useT } from '@/i18n/client';

/** A digest is evidence, not a sentence: show enough to recognise it, keep the rest one click away. */
export function shortDigest(value: string) {
  return value.length <= 12 ? value : `${value.slice(0, 12)}…`;
}

const copiedForMs = 2000;

/**
 * The value has to stay readable without the clipboard: a copy can be blocked, and the reader
 * still needs the whole digest to compare it against another source.
 */
export function HashValue({ label, value, className, full = false }: { label: string; value: string; className?: string; full?: boolean }) {
  const t = useT();
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (status !== 'copied') return;
    const timer = setTimeout(() => setStatus('idle'), copiedForMs);
    return () => clearTimeout(timer);
  }, [status]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  };
  return (
    <span className={cn('flex flex-wrap items-center gap-x-2 gap-y-1', className)}>
      <span className="label-mono">{label}</span>
      {full
        ? <code className="font-mono text-xs break-all text-[var(--text-secondary)]" title={value} aria-label={value}>{value}</code>
        : <details className="min-w-0">
          <summary className="cursor-pointer">
            <code className="font-mono text-xs break-all text-[var(--text-secondary)]" title={value} aria-label={value}>{shortDigest(value)}</code>
          </summary>
          <code className="mt-1 block font-mono text-xs break-all text-[var(--text-secondary)]">{value}</code>
        </details>}
      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={copy} aria-label={t('studiesSetup.copyNamed', { label })} title={value}>
        <Copy className="h-4 w-4" />
      </Button>
      {status === 'copied' && <span role="status" className="text-xs text-[var(--text-secondary)]">{t('studiesSetup.copied')}</span>}
      {status === 'failed' && <span role="status" className="text-xs text-[var(--color-error)]">{t('studiesSetup.copyFailed')}</span>}
    </span>
  );
}
