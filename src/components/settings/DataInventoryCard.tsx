'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { POLICY_LINKS } from '@/lib/data-inventory';
import { dataInventoryLocalized, inventoryPromise } from '@/lib/data-inventory-localized';
import { useT } from '@/i18n/client';

const POLICY_LABEL_KEYS: Record<string, string> = {
    '/privacy': 'common.footer.privacy',
    '/terms': 'common.footer.terms',
    '/cookies': 'common.footer.cookies',
};

/**
 * Settings → Privacy and consent → Your data.
 *
 * The whole list, in the person's words, with the retention window the purge job actually keeps
 * and a link to the binding policy. If a row is not here, we do not store it.
 */
export function DataInventoryCard() {
    const t = useT();
    const inventory = dataInventoryLocalized(t);

    return (
        <details className="group border-t border-[var(--color-border)] pt-2">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-[var(--text-primary)] [&::-webkit-details-marker]:hidden">
                {t('settings.data.title')}
                <ChevronDown className="h-4 w-4 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-4 pt-2">
                <p className="text-sm text-[var(--text-tertiary)]">{inventoryPromise(t)}</p>

                <ul className="space-y-3">
                    {inventory.map((thing) => (
                        <li key={thing.name} className="text-sm">
                            <p className="font-medium text-[var(--text-primary)]">
                                {thing.name}
                                <span className="ml-2 font-normal text-[var(--text-tertiary)]">
                                    {thing.retentionDays === null
                                        ? t('settings.data.keptUntilDeleted')
                                        : t('settings.data.deletedAfter', { days: thing.retentionDays })}
                                </span>
                            </p>
                            <p className="text-[var(--text-secondary)]">{thing.what}</p>
                            <p className="text-xs text-[var(--text-tertiary)]">
                                {thing.why} · {thing.where}
                            </p>
                        </li>
                    ))}
                </ul>

                <p className="text-xs text-[var(--text-tertiary)]">
                    {t('settings.data.bindingPrefix')}{' '}
                    {POLICY_LINKS.map((link, index) => (
                        <React.Fragment key={link.href}>
                            {index > 0 && (index === POLICY_LINKS.length - 1 ? t('settings.data.bindingLast') : t('settings.data.bindingMiddle'))}
                            <Link href={link.href} className="underline decoration-dotted underline-offset-2 hover:text-[var(--text-primary)]">
                                {(POLICY_LABEL_KEYS[link.href] ? t(POLICY_LABEL_KEYS[link.href]) : link.label).toLowerCase()}
                            </Link>
                        </React.Fragment>
                    ))}
                    .
                </p>
            </div>
        </details>
    );
}
