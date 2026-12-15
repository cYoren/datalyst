import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/i18n/client';
import { ScheduleHistory } from './schedule-history';

const daily = { effectiveDate: '2026-01-01', timeZone: 'America/New_York', weekdays: [0, 1, 2, 3, 4, 5, 6], times: ['01:30', '02:30'] };

afterEach(() => vi.unstubAllGlobals());

function fakeServer() {
    let history = [daily];
    let generation = 0;
    let failPost = false;
    let failBarrier = false;
    const methods: string[] = [];
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET';
        methods.push(method);
        if (method === 'PUT') {
            if (failBarrier) { failBarrier = false; return Response.json({}, { status: 503 }); }
            generation++; return Response.json({ generation });
        }
        if (method === 'GET') return Response.json({ history, generation });
        const body = JSON.parse(String(init?.body));
        if (body.generation !== generation || body.expectedLength !== history.length) return Response.json({}, { status: 409 });
        history = [...history, body.version];
        if (failPost) { failPost = false; throw new Error('response lost'); }
        return Response.json({ history }, { status: 201 });
    });
    vi.stubGlobal('fetch', fetcher);
    return { methods, fetcher, loseNextResponse: () => { failPost = true; }, failNextBarrier: () => { failBarrier = true; } };
}

describe('medication schedule editor', () => {
    it('shows DST gaps and overlaps and saves a stop without changing the past', async () => {
        const server = fakeServer();
        render(<ScheduleHistory medicationId="m1" consent archived={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Show schedule' }));
        expect(await screen.findByText(/2026-01-01/)).toBeInTheDocument();
        expect(server.methods.slice(0, 2)).toEqual(['PUT', 'GET']);
        fireEvent.change(screen.getByLabelText('Check a date for clock changes'), { target: { value: '2026-03-08' } });
        fireEvent.click(screen.getByRole('button', { name: 'Check date' }));
        expect(screen.getByText(/02:30.*does not exist/)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Check a date for clock changes'), { target: { value: '2026-11-01' } });
        fireEvent.click(screen.getByRole('button', { name: 'Check date' }));
        expect(screen.getByText(/01:30.*occurs twice.*UTC-04:00.*UTC-05:00/)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-12-01' } });
        fireEvent.click(screen.getByLabelText('Stop schedule from this date'));
        fireEvent.click(screen.getByRole('button', { name: 'Save schedule change' }));
        expect((await screen.findByText(/2026-12-01/)).closest('li')).toHaveTextContent('Stopped');
        expect(screen.getByText(/2026-01-01/)).toBeInTheDocument();
    });

    it('fences a lost response before reloading and keeps editing blocked until recovery', async () => {
        const server = fakeServer();
        render(<ScheduleHistory medicationId="m1" consent archived={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Show schedule' }));
        await screen.findByText(/2026-01-01/);
        fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2027-01-01' } });
        fireEvent.click(screen.getByLabelText('Stop schedule from this date'));
        server.loseNextResponse();
        fireEvent.click(screen.getByRole('button', { name: 'Save schedule change' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('may have been saved');
        expect(screen.getByRole('button', { name: 'Save schedule change' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Resolve and reload schedule' }));
        expect((await screen.findByText(/2027-01-01/)).closest('li')).toHaveTextContent('Stopped');
        expect(server.methods.slice(-2)).toEqual(['PUT', 'GET']);
    });

    it('shows history without write controls after consent withdrawal in Portuguese', async () => {
        fakeServer();
        render(<I18nProvider locale="pt-BR"><ScheduleHistory medicationId="m1" consent={false} archived={false} /></I18nProvider>);
        fireEvent.click(screen.getByRole('button', { name: 'Mostrar horários' }));
        await waitFor(() => expect(screen.getByText(/2026-01-01/)).toBeInTheDocument());
        expect(screen.queryByRole('button', { name: 'Salvar alteração de horários' })).not.toBeInTheDocument();
    });

    it('keeps editing blocked when the recovery barrier fails and allows retry', async () => {
        const server = fakeServer();
        server.failNextBarrier();
        render(<ScheduleHistory medicationId="m1" consent archived={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Show schedule' }));
        await screen.findByRole('alert');
        expect(server.methods).toEqual(['PUT']);
        expect(screen.queryByRole('button', { name: 'Save schedule change' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Resolve and reload schedule' }));
        await screen.findByText(/2026-01-01/);
        expect(server.methods).toEqual(['PUT', 'PUT', 'GET']);
        expect(screen.getByRole('button', { name: 'Save schedule change' })).toBeEnabled();
    });
});
