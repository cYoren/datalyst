import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HashValue, shortDigest } from './HashValue';

const digest = 'b'.repeat(64);

function stubClipboard(writeText: () => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(writeText) } });
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('HashValue', () => {
  it('shows twelve characters and keeps the whole value one disclosure away', () => {
    render(<HashValue label="Protocol hash" value={digest} />);
    const shown = screen.getByLabelText(digest);
    expect(shown).toHaveTextContent(`${'b'.repeat(12)}…`);
    expect(shown).toHaveAttribute('title', digest);
    // The clipboard can be blocked, so the full value has to be selectable without it.
    expect(screen.getByText(digest)).toBeInTheDocument();
  });

  it('shows the whole value on a page where it has to be checked by eye', () => {
    render(<HashValue full label="Protocol hash" value={digest} />);
    expect(screen.getByLabelText(digest)).toHaveTextContent(digest);
    expect(screen.queryByText(`${'b'.repeat(12)}…`)).not.toBeInTheDocument();
  });

  it('copies the whole value, not the shortened one', async () => {
    const writeText = vi.fn(async () => {});
    stubClipboard(writeText);
    render(<HashValue label="Protocol hash" value={digest} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Protocol hash' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(digest));
    expect(await screen.findByRole('status')).toHaveTextContent('Copied');
  });

  it('says so and points at the selectable value when the copy is refused', async () => {
    stubClipboard(async () => { throw new Error('blocked'); });
    render(<HashValue label="Protocol hash" value={digest} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Protocol hash' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Could not copy. Select the value instead.');
  });

  it('stops saying it copied after two seconds', async () => {
    vi.useFakeTimers();
    stubClipboard(async () => {});
    render(<HashValue label="Protocol hash" value={digest} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Protocol hash' }));
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByRole('status')).toHaveTextContent('Copied');
    act(() => { vi.advanceTimersByTime(2000); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('leaves a short value alone', () => {
    expect(shortDigest('0xabc')).toBe('0xabc');
    expect(shortDigest('0123456789abc')).toBe('0123456789ab…');
  });
});
