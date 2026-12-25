'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useOptionalToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/client';

type ShareCard = {
    id: string;
    kind: 'correlation' | 'streak' | string;
    createdAt: string;
    expiresAt: string;
    revokedAt: string | null;
    lastViewedAt: string | null;
    viewCount: number;
};

const fetcher = async (url: string) => {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('Request failed');
    return response.json() as Promise<{ cards: ShareCard[] }>;
};

function formatDay(iso: string) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}/${date.getUTCFullYear()}`;
}

function kindLabel(kind: string, t: ReturnType<typeof useT>) {
    return kind === 'streak' ? t('share.cards.kind.streak') : t('share.cards.kind.correlation');
}

/** Owner list of shared result cards, with the revoke action beside each active link. */
export function ShareCardsPanel() {
    const t = useT();
    const toast = useOptionalToast();
    const { data, error: loadFailed, mutate } = useSWR('/api/share/cards', fetcher);
    const [pendingRevoke, setPendingRevoke] = useState<ShareCard | null>(null);
    const [revoking, setRevoking] = useState(false);
    const [error, setError] = useState('');

    const cards = (data?.cards ?? []).filter(
        (card) => card.revokedAt === null && new Date(card.expiresAt) > new Date(),
    );

    const revoke = async (card: ShareCard) => {
        setRevoking(true);
        setError('');
        try {
            const response = await fetch(`/api/share/cards/${card.id}`, { method: 'DELETE' });
            if (!response.ok) setError(t('share.cards.revokeError'));
            else toast?.info(t('share.cards.revokedToast'));
            await mutate();
        } catch {
            setError(t('share.cards.revokeError'));
        } finally {
            setRevoking(false);
            setPendingRevoke(null);
        }
    };

    return (
        <Card className="space-y-4 p-6">
            <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('share.cards.title')}</h2>
                <p className="text-sm text-[var(--text-secondary)]">{t('share.cards.description')}</p>
            </div>

            <div className="space-y-2 border-t border-[var(--color-border)] pt-4">
                <h3 className="text-sm font-medium text-[var(--text-primary)]">{t('share.cards.active')}</h3>
                {loadFailed ? (
                    <p role="alert" className="text-sm text-[var(--color-error)]">{t('share.cards.loadError')}</p>
                ) : cards.length === 0 ? (
                    <p className="text-sm text-[var(--text-secondary)]">{t('share.cards.none')}</p>
                ) : (
                    <ul className="divide-y divide-[var(--color-border)]">
                        {cards.map((card) => (
                            <li key={card.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                <div className="min-w-0 space-y-1">
                                    <p className="text-sm text-[var(--text-primary)]">{kindLabel(card.kind, t)}</p>
                                    <p className="text-xs text-[var(--text-secondary)]">
                                        {t('share.cards.linkLine', {
                                            created: formatDay(card.createdAt),
                                            date: formatDay(card.expiresAt),
                                            count: card.viewCount,
                                        })}
                                    </p>
                                </div>
                                <Button size="sm" variant="outline" onClick={() => setPendingRevoke(card)}>
                                    {t('share.cards.revoke')}
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
                {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
            </div>

            <ConfirmDialog
                isOpen={pendingRevoke !== null}
                title={t('share.cards.revokeTitle')}
                description={t('share.cards.revokeConfirm')}
                confirmLabel={t('share.cards.revokeAction')}
                cancelLabel={t('common.actions.cancel')}
                closeLabel={t('common.actions.close')}
                isLoading={revoking}
                onCancel={() => setPendingRevoke(null)}
                onConfirm={async () => {
                    if (!pendingRevoke) return;
                    await revoke(pendingRevoke);
                }}
            />
        </Card>
    );
}
