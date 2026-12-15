import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StudyDashboard } from './StudyWorkspace';

const state = vi.hoisted(() => ({ status: 'PUBLISHING', role: 'OWNER', nameAvailable: true, paused: true, approved: false, statusError: false, mutate: vi.fn(), receiptMutate: vi.fn() }));
vi.mock('swr', () => ({
  default: (url: string) => url === '/api/studies'
    ? { data: { researcher: state.nameAvailable ? [{ id: 'synthetic-study', name: 'Synthetic pilot', status: state.status }] : [], participant: [] } }
    : url.endsWith('/publish-status')
    ? { data: { status: state.status, role: state.role, pausedAt: state.paused ? '2026-12-01' : null, pauseReason: state.paused ? 'RPC unavailable' : null, sponsorApprovedAt: state.approved ? '2026-12-01' : null }, error: state.statusError ? new Error('unavailable') : undefined, mutate: state.mutate }
    : url.includes('/receipts')
    ? { data: url.includes('?cursor=') ? { items: [{ id: 'two', kind: 'report', sequence: 1, generation: 0, state: 'NEEDS_ATTENTION' }], nextCursor: null } : { items: [{ id: 'one', kind: 'lock', sequence: 0, generation: 0, state: 'FINAL' }], nextCursor: 'next+/=' }, mutate: state.receiptMutate }
    : { error: new Error('Evidence export for v2 studies is handled by the research host') },
}));

afterEach(() => { vi.restoreAllMocks(); state.status = 'PUBLISHING'; state.role = 'OWNER'; state.nameAvailable = true; state.paused = true; state.approved = false; state.statusError = false; state.mutate.mockReset(); state.receiptMutate.mockReset(); });

it('hides owner-only collection and stop controls from coordinators', () => {
  state.status = 'COLLECTING';
  state.role = 'COORDINATOR';
  render(<StudyDashboard id="synthetic-study" />);
  expect(screen.queryByRole('button', { name: 'Close collection' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Stop study' })).not.toBeInTheDocument();
});

it('removes actions and old confirmations when a status refresh fails', () => {
  state.status = 'RECRUITING';
  const { rerender } = render(<StudyDashboard id="synthetic-study" />);
  fireEvent.click(screen.getByRole('button', { name: 'Close enrolment' }));
  state.statusError = true;
  rerender(<StudyDashboard id="synthetic-study" />);
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Confirm close enrolment' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Stop study' })).not.toBeInTheDocument();
  state.statusError = false;
  rerender(<StudyDashboard id="synthetic-study" />);
  expect(screen.queryByRole('button', { name: 'Confirm close enrolment' })).not.toBeInTheDocument();
});

it('shows publication status for a v2 study without pretending the dashboard is complete', () => {
  render(<StudyDashboard id="synthetic-study" />);
  expect(screen.getByRole('heading', { name: 'Synthetic pilot' })).toBeInTheDocument();
  expect(screen.getByText(/Publication paused: RPC unavailable/)).toBeInTheDocument();
  expect(screen.getByText('Sponsor approval not recorded.')).toBeInTheDocument();
  expect(screen.getByText(/Protocol details and other lifecycle controls are not available/)).toBeInTheDocument();
});

it('shows receipt states and navigates paginated results', () => {
  render(<StudyDashboard id="synthetic-study" />);
  expect(screen.getByText('Final', { exact: true })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh receipts' }));
  expect(state.receiptMutate).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Next receipts' }));
  expect(screen.getByText('Needs attention')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Previous receipts' }));
  expect(screen.getByText('Final', { exact: true })).toBeInTheDocument();
});

it('records a deviation only after a type is selected and clears the form on success', async () => {
  state.status = 'COLLECTING';
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
  render(<StudyDashboard id="synthetic-study" />);
  expect(screen.getByRole('button', { name: 'Save deviation' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Deviation type'), { target: { value: 'missed-window' } });
  fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: '  synthetic note  ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save deviation' }));
  await waitFor(() => expect(fetchSpy).toHaveBeenCalledWith('/api/studies/synthetic-study/deviations', expect.objectContaining({ method: 'POST', body: JSON.stringify({ code: 'missed-window', note: 'synthetic note' }) })));
  expect(await screen.findByText('Deviation recorded.')).toBeInTheDocument();
  expect(screen.getByLabelText('Note (optional)')).toHaveValue('');
});

it('retains a rejected deviation for correction', async () => {
  state.status = 'RECRUITING';
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"error":"Forbidden"}', { status: 403 }));
  render(<StudyDashboard id="synthetic-study" />);
  fireEvent.change(screen.getByLabelText('Deviation type'), { target: { value: 'other' } });
  fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: 'synthetic note' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save deviation' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not record the deviation');
  expect(screen.getByLabelText('Note (optional)')).toHaveValue('synthetic note');
});

it('requires a reason and renewed confirmation before stopping', async () => {
  state.status = 'RECRUITING';
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
  render(<StudyDashboard id="synthetic-study" />);
  fireEvent.click(screen.getByRole('button', { name: 'Stop study' }));
  expect(screen.getByText('Study: Synthetic pilot')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Stop study' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Why are you stopping?'), { target: { value: 'safety' } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'I understand this stop is permanent' }));
  fireEvent.change(screen.getByLabelText('Why are you stopping?'), { target: { value: 'technical' } });
  expect(screen.getByRole('button', { name: 'Stop study' })).toBeDisabled();
  expect(fetchSpy).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'I understand this stop is permanent' }));
  fireEvent.click(screen.getByRole('button', { name: 'Stop study' }));
  await waitFor(() => expect(fetchSpy).toHaveBeenCalledWith('/api/studies/synthetic-study/stop', expect.objectContaining({ method: 'POST', body: '{"reason":"technical"}' })));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ status: 'STOPPED' }), { revalidate: true }));
});

it('clears stop confirmation when the study status changes', () => {
  state.status = 'RECRUITING';
  const { rerender } = render(<StudyDashboard id="synthetic-study" />);
  fireEvent.click(screen.getByRole('button', { name: 'Stop study' }));
  fireEvent.change(screen.getByLabelText('Why are you stopping?'), { target: { value: 'safety' } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'I understand this stop is permanent' }));
  state.status = 'COLLECTING';
  rerender(<StudyDashboard id="synthetic-study" />);
  expect(screen.queryByRole('checkbox', { name: 'I understand this stop is permanent' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Stop study' }));
  expect(screen.getByRole('button', { name: 'Stop study' })).toBeDisabled();
});

it('shows a stop error without claiming the study stopped', async () => {
  state.status = 'RECRUITING';
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"error":"Forbidden"}', { status: 403 }));
  render(<StudyDashboard id="synthetic-study" />);
  fireEvent.click(screen.getByRole('button', { name: 'Stop study' }));
  fireEvent.change(screen.getByLabelText('Why are you stopping?'), { target: { value: 'safety' } });
  fireEvent.click(screen.getByRole('checkbox', { name: 'I understand this stop is permanent' }));
  fireEvent.click(screen.getByRole('button', { name: 'Stop study' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not stop the study');
  expect(state.mutate).not.toHaveBeenCalled();
});

it('prevents stop and deviation submissions while enrolment close is pending', async () => {
  state.status = 'RECRUITING';
  let finish!: (response: Response) => void;
  vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  render(<StudyDashboard id="synthetic-study" />);
  fireEvent.change(screen.getByLabelText('Deviation type'), { target: { value: 'other' } });
  fireEvent.click(screen.getByRole('button', { name: 'Close enrolment' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm close enrolment' }));
  expect(screen.getByRole('button', { name: 'Stop study' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Save deviation' })).toBeDisabled();
  finish(new Response('{}', { status: 200 }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Stop study' })).toBeEnabled());
});

it('does not offer stopping after the study has stopped', () => {
  state.status = 'STOPPED';
  render(<StudyDashboard id="synthetic-study" />);
  expect(screen.queryByRole('button', { name: 'Stop study' })).not.toBeInTheDocument();
});

it('does not offer controls when the study cannot be identified', () => {
  state.status = 'RECRUITING';
  state.nameAvailable = false;
  render(<StudyDashboard id="synthetic-study" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Could not identify this study');
  expect(screen.queryByRole('button', { name: 'Close enrolment' })).not.toBeInTheDocument();
});

it('requires approval, an unpaused lock, and confirmation before opening enrolment', async () => {
  state.status = 'LOCKED';
  state.role = 'COORDINATOR';
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
  const { rerender } = render(<StudyDashboard id="synthetic-study" />);
  expect(screen.queryByRole('button', { name: 'Open enrolment' })).not.toBeInTheDocument();
  state.approved = true;
  rerender(<StudyDashboard id="synthetic-study" />);
  expect(screen.queryByRole('button', { name: 'Open enrolment' })).not.toBeInTheDocument();
  state.paused = false;
  rerender(<StudyDashboard id="synthetic-study" />);
  fireEvent.click(screen.getByRole('button', { name: 'Open enrolment' }));
  expect(fetchSpy).not.toHaveBeenCalled();
  state.paused = true;
  rerender(<StudyDashboard id="synthetic-study" />);
  expect(screen.queryByRole('button', { name: 'Confirm open enrolment' })).not.toBeInTheDocument();
  state.paused = false;
  rerender(<StudyDashboard id="synthetic-study" />);
  expect(screen.queryByRole('button', { name: 'Confirm open enrolment' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Open enrolment' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm open enrolment' }));
  await waitFor(() => expect(fetchSpy).toHaveBeenCalledWith('/api/studies/synthetic-study/enrolment-open', expect.objectContaining({ method: 'POST', body: '{}' })));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ status: 'RECRUITING' }), { revalidate: false }));
});

it('requires confirmation before closing enrolment and refreshes status after success', async () => {
  state.status = 'RECRUITING';
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
  render(<StudyDashboard id="synthetic-study" />);
  fireEvent.click(screen.getByRole('button', { name: 'Close enrolment' }));
  expect(fetchSpy).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(fetchSpy).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Close enrolment' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm close enrolment' }));
  await waitFor(() => expect(fetchSpy).toHaveBeenCalledWith('/api/studies/synthetic-study/enrolment-close', expect.objectContaining({ method: 'POST', body: '{}' })));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ status: 'COLLECTING' }), { revalidate: false }));
});

it('shows an error if the server rejects closing enrolment', async () => {
  state.status = 'RECRUITING';
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"error":"Forbidden"}', { status: 403 }));
  render(<StudyDashboard id="synthetic-study" />);
  fireEvent.click(screen.getByRole('button', { name: 'Close enrolment' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm close enrolment' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not close enrolment');
  expect(state.mutate).not.toHaveBeenCalled();
});

it('requires confirmation before closing collection', async () => {
  state.status = 'COLLECTING';
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
  render(<StudyDashboard id="synthetic-study" />);
  fireEvent.click(screen.getByRole('button', { name: 'Close collection' }));
  expect(fetchSpy).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm close collection' }));
  await waitFor(() => expect(fetchSpy).toHaveBeenCalledWith('/api/studies/synthetic-study/collection-close', expect.objectContaining({ method: 'POST', body: '{}' })));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledWith(expect.objectContaining({ status: 'ANALYSIS' }), { revalidate: false }));
});

it('requires a new confirmation if the study status changes while confirmation is open', () => {
  state.status = 'RECRUITING';
  const fetchSpy = vi.spyOn(globalThis, 'fetch');
  const { rerender } = render(<StudyDashboard id="synthetic-study" />);
  fireEvent.click(screen.getByRole('button', { name: 'Close enrolment' }));
  state.status = 'COLLECTING';
  rerender(<StudyDashboard id="synthetic-study" />);
  expect(screen.queryByRole('button', { name: 'Confirm close collection' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Close collection' })).toBeInTheDocument();
  expect(fetchSpy).not.toHaveBeenCalled();
});
