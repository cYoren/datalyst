import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ read: vi.fn(), allow: vi.fn() }));
vi.mock('@/services/timeline-share.service', () => ({
    readPublicTimelineShare: mocks.read,
    allowPublicShareRead: mocks.allow,
}));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); } }));

import SharedTimelinePage, { metadata } from './page';

const TOKEN = 'b'.repeat(43);
const DAY = 86_400_000;
const NOW = new Date('2026-12-03T12:00:00.000Z');

function view(overrides: Record<string, unknown> = {}) {
    return {
        ownerLabel: 'Maria',
        periodStart: new Date(NOW.getTime() - 30 * DAY),
        periodEnd: NOW,
        createdAt: NOW,
        expiresAt: new Date(NOW.getTime() + 30 * DAY),
        includeMedications: true,
        includeLabs: true,
        includeSymptoms: false,
        medications: [{
            name: 'Levotiroxina', formulation: 'comprimido', strength: '50 mcg', dose: '1 comprimido',
            route: 'oral', schedule: 'manhã', archived: false, taken: 2, skipped: 0, missed: 1,
        }],
        doses: [{
            occurredAt: NOW, timeZone: 'America/Sao_Paulo', medication: 'Levotiroxina · comprimido',
            amount: '1 comprimido', status: 'taken',
        }],
        labs: [{
            name: 'TSH', value: '2.1', unit: 'mIU/L', referenceRange: '0.4 to 4.0',
            collectedAt: NOW, source: 'imported', provenance: 'Laboratório Central',
        }],
        symptoms: [],
        ...overrides,
    };
}

async function html(token = TOKEN) {
    return renderToStaticMarkup(await SharedTimelinePage({ params: Promise.resolve({ token }) }));
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.allow.mockResolvedValue(true);
    mocks.read.mockResolvedValue(view());
});

describe('the public shared timeline', () => {
    it('is never indexed or cached', () => {
        expect(metadata.robots).toEqual({ index: false, follow: false, nocache: true });
    });

    it('answers a 404 for an unknown, expired or revoked token', async () => {
        mocks.read.mockResolvedValue(null);
        await expect(html()).rejects.toThrow('NOT_FOUND');
        expect(mocks.read).toHaveBeenCalledWith(TOKEN);
    });

    it('passes the token through unchanged and never anything else', async () => {
        await html();
        expect(mocks.read.mock.calls[0]).toEqual([TOKEN]);
    });

    it('shows the first name, the period and the records chosen', async () => {
        const markup = await html();
        expect(markup).toContain('Timeline shared by Maria');
        expect(markup).toContain('Medications');
        expect(markup).toContain('Levotiroxina');
        expect(markup).toContain('In this period: 2 taken, 0 skipped, 1 missed');
        expect(markup).toContain('Lab results');
        expect(markup).toContain('0.4 to 4.0');
        expect(markup).toContain('imported');
        expect(markup).toContain('Laboratório Central');
        // Symptoms were not part of this link.
        expect(markup).not.toContain('Check-in symptoms');
    });

    it('falls back to a neutral label and never shows an account id', async () => {
        mocks.read.mockResolvedValue(view({ ownerLabel: '' }));
        const markup = await html();
        expect(markup).toContain('Timeline shared by Patient');
        expect(markup).not.toContain('owner-1');
        expect(markup).not.toContain('@');
    });

    it('shows only the sections the person included', async () => {
        mocks.read.mockResolvedValue(view({ includeMedications: false, includeLabs: false, includeSymptoms: true, symptoms: [{ tracker: 'Sleep', variable: 'Hours', unit: 'h', points: [{ date: '2026-11-20', value: '7' }] }] }));
        const markup = await html();
        expect(markup).not.toContain('Medications');
        expect(markup).not.toContain('Lab results');
        expect(markup).toContain('Check-in symptoms');
        expect(markup).toContain('Sleep · Hours');
        expect(markup).toContain('20/11/2026: 7 h');
    });

    it('is honest about an empty period instead of hiding the section', async () => {
        mocks.read.mockResolvedValue(view({ medications: [], doses: [], labs: [] }));
        const markup = await html();
        expect(markup).toContain('No medications in this period.');
        expect(markup).toContain('No lab results in this period.');
    });

    it('says it is not a medical record and explains provenance', async () => {
        const markup = await html();
        expect(markup).toContain('not a medical record');
        expect(markup).toContain('The source of each lab result says where the value came from');
    });

    it('stops serving when the read limit is reached, without touching the token', async () => {
        mocks.allow.mockResolvedValue(false);
        const markup = await html();
        expect(markup).toContain('This page cannot be shown right now');
        expect(mocks.read).not.toHaveBeenCalled();
    });
});
