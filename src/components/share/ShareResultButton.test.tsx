import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShareResultButton } from './ShareResultButton';

const fetchMock = vi.fn();
const URL_TOKEN = 'a'.repeat(43);
const cardUrl = `${window.location.origin}/share/card/${URL_TOKEN}`;

beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ token: URL_TOKEN }),
    });
    vi.stubGlobal('fetch', fetchMock);
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn() }, configurable: true });
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('ShareResultButton', () => {
    it('creates a nameless correlation card and opens the web share sheet', async () => {
        const share = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'share', { value: share, configurable: true });

        render(<ShareResultButton kind="correlation" />);
        fireEvent.click(screen.getByRole('button', { name: /Share result/i }));

        await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
        expect(fetchMock).toHaveBeenCalledWith('/api/share/cards', expect.objectContaining({
            method: 'POST',
            body: JSON.stringify({ kind: 'correlation', includeNames: false }),
        }));
        expect(share.mock.calls[0][0].url).toBe(cardUrl);
        expect(screen.getByText(cardUrl)).toBeInTheDocument();
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Shared.'));
    });

    it('copies the link when the browser has no share sheet', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

        render(<ShareResultButton kind="streak" />);
        fireEvent.click(screen.getByRole('button', { name: /Share streak/i }));

        await waitFor(() => expect(writeText).toHaveBeenCalledWith(cardUrl));
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Link copied'));
        expect(screen.getByText(cardUrl)).toBeInTheDocument();
    });

    it('keeps the created link when share activation is lost (NotAllowedError)', async () => {
        const share = vi.fn().mockRejectedValue(new DOMException('activation', 'NotAllowedError'));
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'share', { value: share, configurable: true });
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

        render(<ShareResultButton kind="correlation" />);
        fireEvent.click(screen.getByRole('button', { name: /Share result/i }));

        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('The card is ready'));
        expect(screen.getByText(cardUrl)).toBeInTheDocument();
        expect(screen.getByRole('status')).not.toHaveTextContent('Could not create');
        expect(writeText).not.toHaveBeenCalled();
        // The separate buttons work directly from the created link.
        fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith(cardUrl));
    });

    it('reports a clipboard failure without claiming the card was not created', async () => {
        const writeText = vi.fn().mockRejectedValue(new Error('denied'));
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

        render(<ShareResultButton kind="streak" />);
        fireEvent.click(screen.getByRole('button', { name: /Share streak/i }));

        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Could not copy automatically'));
        expect(screen.getByRole('status')).not.toHaveTextContent('Could not create');
        expect(screen.getByText(cardUrl)).toBeInTheDocument();
    });

    it('shows 409 reasons and 429 rate limit feedback', async () => {
        fetchMock.mockResolvedValueOnce({ ok: false, status: 409, json: async () => ({ error: 'no_data' }) });
        const { unmount } = render(<ShareResultButton kind="correlation" />);
        fireEvent.click(screen.getByRole('button', { name: /Share result/i }));
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('There is nothing to share yet.'));
        unmount();

        fetchMock.mockResolvedValueOnce({ ok: false, status: 409, json: async () => ({ error: 'too_many' }) });
        const capped = render(<ShareResultButton kind="streak" />);
        fireEvent.click(screen.getByRole('button', { name: /Share streak/i }));
        await waitFor(() => expect(capped.getByRole('status')).toHaveTextContent('You have 10 active cards.'));
        capped.unmount();

        fetchMock.mockResolvedValueOnce({ ok: false, status: 429, json: async () => ({ error: 'rate_limited' }) });
        render(<ShareResultButton kind="correlation" />);
        fireEvent.click(screen.getByRole('button', { name: /Share result/i }));
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Too many links at once. Try again in a minute.'));
    });
});
