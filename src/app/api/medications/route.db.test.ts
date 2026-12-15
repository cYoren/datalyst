// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => vi.fn());
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: auth }));
import { prisma } from '@/lib/prisma';
import { PATCH, POST } from './route';
import { HealthConsentRequired, importUserData } from '@/services/import.service';

// Run only against an explicitly provisioned disposable database.
describe.skipIf(process.env.MEDICATION_RECORD_DB_TEST !== '1')('medication consent with PostgreSQL', () => {
    const owner = `medication-consent-${randomUUID()}`;
    let medicationId: string;
    const record = { substance: 'Synthetic', formulation: null, strength: null, dose: null, doseUnit: null, route: null, schedule: null };
    const request = (method: string, body: unknown) => new Request('http://localhost/api/medications', {
        method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });

    beforeAll(async () => {
        await prisma.user.create({ data: { id: owner, email: `${owner}@example.invalid`, healthDataConsent: true } });
        medicationId = (await prisma.medication.create({ data: { userId: owner, substance: 'Existing', archived: true } })).id;
        auth.mockResolvedValue({ id: owner });
    });
    afterAll(async () => {
        await prisma.user.deleteMany({ where: { id: owner } });
        await prisma.$disconnect();
    });

    for (const operation of ['create', 'edit', 'restore', 'import'] as const) {
        it(`rejects ${operation} queued behind consent withdrawal`, async () => {
            await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: true } });
            let ready!: () => void;
            let release!: () => void;
            const locked = new Promise<void>(resolve => { ready = resolve; });
            const gate = new Promise<void>(resolve => { release = resolve; });
            const withdrawal = prisma.$transaction(async tx => {
                await tx.user.update({ where: { id: owner }, data: { healthDataConsent: false } });
                ready();
                await gate;
            });
            await locked;
            const pending = operation === 'create'
                ? POST(request('POST', record)).then(result => result.status)
                : operation === 'import'
                    ? importUserData(owner, { habits: [], entries: [], medications: [{ ...record, archived: false }] }).then(() => 'imported', error => error instanceof HealthConsentRequired ? 'consent_required' : error)
                    : PATCH(request('PATCH', operation === 'edit' ? { id: medicationId, action: 'edit', record } : { id: medicationId, action: 'restore' })).then(result => result.status);
            try {
                await prisma.$executeRaw`SELECT pg_sleep(0.25)`;
                const waiting = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock' AND query LIKE '%healthDataConsent%FOR UPDATE%'`;
                expect(Number(waiting[0].count)).toBeGreaterThanOrEqual(1);
            } finally {
                release();
                await withdrawal;
            }
            expect(await pending).toBe(operation === 'import' ? 'consent_required' : 403);
            expect(await prisma.medication.count({ where: { userId: owner } })).toBe(1);
            const existing = await prisma.medication.findUniqueOrThrow({ where: { id: medicationId } });
            expect(existing).toMatchObject({ substance: 'Existing', archived: true });
        });
    }
});
