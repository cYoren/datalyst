import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiInsightsPanel } from './AiInsightsPanel';

afterEach(() => vi.unstubAllGlobals());

/**
 * The panel exists to make weak evidence visible: a reader compares two findings by their row
 * values, so the rows must carry the same labels in the same order and the sample size must stay
 * with its own coefficient and p-value. The caveat is stated once, and every finding points at it.
 */
describe('AI insights evidence rows', () => {
    it('labels every finding the same way and keeps each sample size with its own number', async () => {
        const result = {
            findings: [
                { evidence: { id: 2, variable1: { habit: 'Sleep' }, variable2: { habit: 'Energy' }, coefficient: 0.61, pValue: 0.00718542, n: 18 }, explanation: 'Few observations.' },
                { evidence: { id: 1, variable1: { habit: 'Walk' }, variable2: { habit: 'Focus' }, coefficient: 0.6, pValue: 5.54e-19, n: 180 }, explanation: 'Many observations.' },
            ],
            nextExperiment: { directions: [{ independentId: 'habit-walk', dependentId: 'habit-focus', change: 'Walk', measure: 'Focus', power: null }], note: 'Review feasibility.' },
            limitations: 'Exploratory evidence.',
        };
        vi.stubGlobal('fetch', vi.fn(async (url: string) => url.endsWith('/consent')
            ? Response.json({ consent: true, configured: true })
            : Response.json({ state: 'ready', result })));

        render(<AiInsightsPanel />);
        fireEvent.click(await screen.findByRole('button', { name: 'Explain my evidence' }));

        const rows = await screen.findAllByRole('article');
        expect(rows).toHaveLength(2);
        for (const row of rows) {
            expect(within(row).getAllByRole('term').map(term => term.textContent))
                .toEqual(['Observations', 'Correlation', 'p-value']);
        }
        expect(within(rows[0]).getAllByRole('definition').map(cell => cell.textContent))
            .toEqual(['18', '0.610', '0.00719']);
        expect(within(rows[1]).getAllByRole('definition').map(cell => cell.textContent))
            .toEqual(['180', '0.600', '5.54e-19']);
        const caveat = screen.getByText(/does not prove that one caused the other/);
        for (const row of rows) expect(row).toHaveAccessibleDescription(caveat.textContent ?? '');
        expect(screen.getByText('A correlation does not say which way the effect runs.')).toBeInTheDocument();
    });

    it('shows the Pro paywall when a free user hits the AI budget wall', async () => {
        vi.stubGlobal('fetch', vi.fn(async (url: string) => url.endsWith('/consent')
            ? Response.json({ consent: true, configured: true })
            : Response.json({ state: 'budget_exceeded' }, { status: 429 })));

        render(<AiInsightsPanel />);
        fireEvent.click(await screen.findByRole('button', { name: 'Explain my evidence' }));

        expect(await screen.findByText(/free AI explanation for this week/i)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'See Pro plans' })).toHaveAttribute('href', '/pro');
    });
});
