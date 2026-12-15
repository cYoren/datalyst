// @vitest-environment node
/**
 * The matrix refuses to show a dose count against another dose count.
 *
 * Two medications taken on the same schedule move together by construction, so the cell would read
 * as a discovery when it is only the schedule. The engine already skips these pairs, and the matrix
 * has to agree with it: a null cell renders empty instead of showing a coefficient.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
    auth: vi.fn(),
    habits: vi.fn(),
    medications: vi.fn(),
    doses: vi.fn(),
    user: vi.fn(),
}));

vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: mock.auth }));
vi.mock('@/lib/prisma', () => ({ prisma: {
    habit: { findMany: mock.habits },
    medication: { findMany: mock.medications },
    medicationDose: { findMany: mock.doses },
    user: { findUnique: mock.user },
} }));
vi.mock('@/i18n/server', async () => {
    const { makeTranslate } = await import('@/i18n/translate');
    return { getT: async () => makeTranslate('en') };
});

import { GET } from './route';

const today = new Date();
today.setUTCHours(0, 0, 0, 0);
const dayAt = (offset: number) => new Date(today.getTime() + offset * 86_400_000);
const DAYS = Array.from({ length: 6 }, (_, index) => dayAt(index - 5));

/** A check-in with one numeric variable, which is all the matrix reads. */
const entry = (day: Date, value: number) => ({
    logicalDate: day,
    subvariableEntries: [{ subvariableId: 'mood-1', numericValue: value }],
});

/** Doses taken per day, alternating so the dose variable has variance. */
const dosesTaken = (index: number) => (index % 2) + 1;

beforeEach(() => {
    vi.clearAllMocks();
    mock.auth.mockResolvedValue({ id: 'owner' });
    mock.habits.mockResolvedValue([{
        id: 'habit-1',
        name: 'Mood',
        icon: 'smile',
        subvariables: [{ id: 'mood-1', name: 'Overall mood' }],
        entries: DAYS.map((day, index) => entry(day, [3, 5, 4, 6, 5, 7][index])),
    }]);
    mock.medications.mockResolvedValue([
        { id: 'med-a', substance: 'Sertraline', createdAt: dayAt(-60) },
        { id: 'med-b', substance: 'Ibuprofen', createdAt: dayAt(-60) },
    ]);
    mock.doses.mockResolvedValue(['med-a', 'med-b'].flatMap(medicationId => DAYS.flatMap((day, index) => (
        Array.from({ length: dosesTaken(index) }, (_, doseIndex) => ({
            medicationId,
            status: 'taken',
            occurredAt: new Date(day.getTime() + (8 + doseIndex) * 3_600_000),
            timeZone: 'UTC',
        }))
    ))));
    mock.user.mockResolvedValue({ timezone: 'UTC' });
});

async function matrixFor() {
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json() as {
        variables: { id: string }[];
        matrix: (number | null)[][];
    };
    const indexOf = (id: string) => body.variables.findIndex(variable => variable.id === id);
    return { body, indexOf };
}

describe('GET /api/correlations with medications', () => {
    it('leaves the cell between two dose counts empty', async () => {
        const { body, indexOf } = await matrixFor();

        expect(body.variables.map(variable => variable.id)).toEqual(['mood-1', 'med:med-a', 'med:med-b']);

        const a = indexOf('med:med-a');
        const b = indexOf('med:med-b');
        expect(body.matrix[a][b]).toBeNull();
        expect(body.matrix[b][a]).toBeNull();
    });

    it('still correlates a dose count against a tracker variable', async () => {
        const { body, indexOf } = await matrixFor();

        const mood = indexOf('mood-1');
        const a = indexOf('med:med-a');
        expect(typeof body.matrix[mood][a]).toBe('number');
        expect(typeof body.matrix[a][mood]).toBe('number');
        // The diagonal is unchanged: a variable is 1 with itself.
        expect(body.matrix[a][a]).toBe(1);
    });
});
