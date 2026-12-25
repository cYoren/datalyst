import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShareResultButton } from './ShareResultButton';

const fetchMock = vi.fn();

beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ token: 'a'.repeat(43) }),
    });
    vi.stubGlobal('fetch', fetchMock);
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
        const payload = share.mock.calls[0][0];
        expect(payload.url).toContain(`/share/card/${'a'.repeat(43)}`);
    });

    it('copies the link when the browser has no share sheet', async () => {
        Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

        render(<ShareResultButton kind="streak" />);
        fireEvent.click(screen.getByRole('button', { name: /Share streak/i }));

        await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
        expect(writeText.mock.calls[0][0]).toContain(`/share/card/${'a'.repeat(43)}`);
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Link copied'));
    });
});
