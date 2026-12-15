'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useT } from '@/i18n/client';

export default function VerifyPage() {
    const t = useT();
    const [bundle, setBundle] = useState('');
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<{ valid?: boolean; signedByDatalyst?: boolean; message?: string; error?: string; proofs?: { kind: string; mode: string; signer: string; uid: string }[] } | null>(null);
    async function verify() {
        setBusy(true); setResult(null);
        try {
            const response = await fetch('/api/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: bundle });
            setResult(await response.json());
        } catch { setResult({ error: t('misc.verify.unavailable') }); }
        finally { setBusy(false); }
    }
    return <main className="min-h-dvh bg-[var(--color-bg-app)] text-[var(--color-text-primary)] pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))]">
        <div className="mx-auto max-w-2xl space-y-6">
            <Link href="/lab" className="text-sm text-[var(--color-accent)]">{t('misc.verify.back')}</Link>
            <div><p className="text-xs text-[var(--color-text-secondary)]">{t('misc.verify.kicker')}</p>
                <h1 className="mt-2 text-3xl font-semibold">{t('misc.verify.title')}</h1></div>
            <p className="text-[var(--color-text-secondary)]">{t('misc.verify.body')}</p>
            <div className="rounded-2xl bg-[var(--color-bg-card)] p-5 space-y-4">
                <label htmlFor="proof-bundle" className="block text-sm font-medium">{t('misc.verify.label')}</label>
                <textarea id="proof-bundle" value={bundle} onChange={e => setBundle(e.target.value)} rows={12} spellCheck={false}
                    className="w-full resize-y rounded-xl bg-[var(--color-bg-subtle)] p-3 font-mono text-xs focus:outline-2 focus:outline-[var(--color-accent)]"
                    placeholder={t('misc.verify.placeholder')} />
                <p className="text-xs text-[var(--color-text-secondary)]">{t('misc.verify.hint')}</p>
                <button type="button" onClick={verify} disabled={busy || !bundle.trim()} className="min-h-11 rounded-full bg-[var(--color-accent)] px-6 py-3 text-sm font-semibold text-[var(--color-on-accent)] disabled:opacity-50">{busy ? t('misc.verify.checking') : t('misc.verify.submit')}</button>
            </div>
            {result && <section aria-live="polite" className="rounded-2xl bg-[var(--color-bg-card)] p-5 space-y-3">
                <h2 className="font-semibold">{result.valid ? t('misc.verify.valid') : t('misc.verify.failed')}</h2>
                <p className="text-sm text-[var(--color-text-secondary)]">{result.error || result.message}</p>
                {result.valid && <p className="text-sm">{result.signedByDatalyst ? t('misc.verify.signerMatches') : t('misc.verify.signerUntrusted')}</p>}
                {result.proofs?.map(proof => <div key={proof.kind} className="text-xs space-y-1"><p>{proof.kind === 'PREREG' ? t('misc.verify.prereg') : t('misc.verify.results')} · {proof.mode === 'offchain' ? t('misc.verify.offchain') : t('misc.verify.onchain')}</p><p className="break-all">{t('misc.verify.signer', { signer: proof.signer })}</p><p className="break-all">{t('misc.verify.uid', { uid: proof.uid })}</p></div>)}
            </section>}
        </div>
    </main>;
}
