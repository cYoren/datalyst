import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShareCta } from './ShareCta';

const PATH = `/share/card/${'f'.repeat(43)}`;
const URL = `${window.location.origin}${PATH}`;

beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn() }, configurable: true });
});

afterEach(() => {
    vi.unstubAllGlobals();
});

function renderCta(showSignup = true) {
    return render(
        <ShareCta
            path={PATH}
            shareTitle="A pattern I found with Datalyst"
            shareText="I found a real pattern across 21 days of check-ins with Datalyst."
            showSignup={showSignup}
        />,
    );
}

describe('ShareCta', () => {
    it('shows the signup CTA and share button, and hides the signup CTA for Pro owners', () => {
        const { unmount } = renderCta();
        expect(screen.getByRole('link', { name: 'Track your own free' })).toHaveAttribute('href', '/register');
        expect(screen.getByRole('button', { name: /Share/i })).toBeInTheDocument();
        unmount();

        renderCta(false);
        expect(screen.queryByRole('link', { name: 'Track your own free' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Share/i })).toBeInTheDocument();
    });

    it('uses the share sheet with the full page URL', async () => {
        const share = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'share', { value: share, configurable: true });
        renderCta();

        fireEvent.click(screen.getByRole('button', { name: /Share/i }));
        await waitFor(() => expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: URL })));
    });

    it('stays quiet when the reader cancels the share sheet', async () => {
        const share = vi.fn().mockRejectedValue(new DOMException('cancel', 'AbortError'));
        Object.defineProperty(navigator, 'share', { value: share, configurable: true });
        renderCta();

        fireEvent.click(screen.getByRole('button', { name: /Share/i }));
        await waitFor(() => expect(share).toHaveBeenCalled());
        expect(screen.getByRole('status')).toHaveTextContent('');
    });

    it('falls back to copy when the browser has no share sheet', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
        renderCta();

        fireEvent.click(screen.getByRole('button', { name: /Share/i }));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith(URL));
        await waitFor(() => expect(screen.getByRole('button', { name: /Link copied/i })).toBeInTheDocument());
    });

    it('reports a copy failure when both share and copy fail', async () => {
        const share = vi.fn().mockRejectedValue(new DOMException('blocked', 'NotAllowedError'));
        const writeText = vi.fn().mockRejectedValue(new Error('denied'));
        Object.defineProperty(navigator, 'share', { value: share, configurable: true });
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
        renderCta();

        fireEvent.click(screen.getByRole('button', { name: /Share/i }));
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Could not copy the link. Copy it from the address bar.'));
        expect(screen.getByRole('button', { name: /^Share$/i })).toBeInTheDocument();
    });
});
