// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';

const auth = vi.hoisted(() => vi.fn());
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: auth }));
import { prisma } from '@/lib/prisma';
import { DELETE, GET, PATCH, POST, PUT } from './route';
import { buildUserExport } from '@/services/export.service';
import { importUserData } from '@/services/import.service';

// Only run with an explicitly provisioned disposable database.
describe.skipIf(process.env.MEDICATION_DOSE_DB_TEST !== '1')('dose history with PostgreSQL', () => {
    const suffix = randomUUID();
    const owner = `dose-owner-${suffix}`;
    const other = `dose-other-${suffix}`;
    let medicationId: string;
    const values = { status: 'taken', occurredAt: '2026-01-01T10:00:00Z', timeZone: 'UTC', amount: 1, unit: 'tablet' };
    const request = (method: string, body: unknown) => new Request('http://localhost/api/medications/doses', {
        method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });

    beforeAll(async () => {
        await prisma.user.createMany({ data: [
            { id: owner, email: `${owner}@example.invalid`, healthDataConsent: true },
            { id: other, email: `${other}@example.invalid`, healthDataConsent: true },
        ] });
        const medication = await prisma.medication.create({ data: { userId: owner, substance: 'Synthetic' } });
        medicationId = medication.id;
    });
    afterAll(async () => {
        await prisma.user.deleteMany({ where: { id: { in: [owner, other] } } });
        await prisma.$disconnect();
    });

    it('deduplicates concurrent delayed retries and scopes keys to the account', async () => {
        const key = randomUUID();
        const otherMedication = await prisma.medication.create({ data: { userId: other, substance: 'Other synthetic' } });
        let release!: () => void;
        let locked!: () => void;
        const ready = new Promise<void>(resolve => { locked = resolve; });
        const gate = new Promise<void>(resolve => { release = resolve; });
        const lock = prisma.$transaction(async tx => {
            await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${owner} FOR UPDATE`;
            locked(); await gate;
        });
        await ready;
        auth.mockResolvedValue({ id: owner });
        const body = { medicationId, requestId: key, values };
        const first = POST(request('POST', body));
        const retry = POST(request('POST', body));
        await prisma.$executeRaw`SELECT pg_sleep(0.25)`;
        const waiting = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock' AND query LIKE '%healthDataConsent%FOR UPDATE%'`;
        release();
        await lock;
        const responses = await Promise.all([first, retry]);
        expect(Number(waiting[0].count)).toBeGreaterThanOrEqual(1);
        expect(responses.map(response => response.status).sort()).toEqual([200, 201]);
        const results = await Promise.all(responses.map(response => response.json()));
        expect(results[0].id).toBe(results[1].id);
        expect(await prisma.medicationDose.count({ where: { userId: owner, requestId: key } })).toBe(1);
        expect((await POST(request('POST', { ...body, values: { ...values, amount: 3 } }))).status).toBe(409);
        auth.mockResolvedValue({ id: other });
        const otherResult = await POST(request('POST', { medicationId: otherMedication.id, requestId: key, values }));
        expect(otherResult.status).toBe(201);
        expect((await otherResult.json()).id).not.toBe(results[0].id);
        await prisma.medicationDose.deleteMany({ where: { requestId: key } });
        await prisma.medication.delete({ where: { id: otherMedication.id } });
    });

    it('cancels a delayed request after consent withdrawal without affecting another account', async () => {
        const key = randomUUID();
        const otherMedication = await prisma.medication.create({ data: { userId: other, substance: 'Other synthetic' } });
        auth.mockResolvedValue({ id: owner });
        await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: false } });
        expect((await DELETE(request('DELETE', { medicationId, requestId: key }))).status).toBe(200);
        expect(await (await DELETE(request('DELETE', { medicationId, requestId: key }))).json()).toEqual({ outcome: 'cancelled' });
        await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: true } });
        const delayed = await POST(request('POST', { medicationId, requestId: key, values }));
        expect(delayed.status).toBe(409);
        expect(await delayed.json()).toEqual({ error: 'request_cancelled' });
        expect(await prisma.medicationDose.count({ where: { userId: owner, requestId: key } })).toBe(0);
        auth.mockResolvedValue({ id: other });
        expect((await DELETE(request('DELETE', { medicationId, requestId: key }))).status).toBe(404);
        expect((await POST(request('POST', { medicationId: otherMedication.id, requestId: key, values }))).status).toBe(201);
        await prisma.medication.delete({ where: { id: otherMedication.id } });
    });

    it('reports a committed dose instead of cancelling or deleting it', async () => {
        const key = randomUUID();
        auth.mockResolvedValue({ id: owner });
        expect((await POST(request('POST', { medicationId, requestId: key, values }))).status).toBe(201);
        await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: false } });
        expect(await (await DELETE(request('DELETE', { medicationId, requestId: key }))).json()).toEqual({ outcome: 'recorded' });
        expect(await prisma.medicationDose.count({ where: { userId: owner, requestId: key } })).toBe(1);
        await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: true } });
        await prisma.medicationDose.deleteMany({ where: { userId: owner, requestId: key } });
    });

    it('serializes concurrent cancellation and creation', async () => {
        const key = randomUUID();
        auth.mockResolvedValue({ id: owner });
        const [created, cancelled] = await Promise.all([
            POST(request('POST', { medicationId, requestId: key, values })),
            DELETE(request('DELETE', { medicationId, requestId: key })),
        ]);
        const result = await cancelled.json();
        expect(cancelled.status).toBe(200);
        if (result.outcome === 'cancelled') {
            expect(created.status).toBe(409);
            expect(await prisma.medicationDose.count({ where: { userId: owner, requestId: key } })).toBe(0);
        } else {
            expect(result.outcome).toBe('recorded');
            expect(created.status).toBe(201);
            expect(await prisma.medicationDose.count({ where: { userId: owner, requestId: key } })).toBe(1);
        }
        await prisma.medicationDose.deleteMany({ where: { userId: owner, requestId: key } });
    });

    it('blocks delayed legacy and stale-generation writes after a keyless barrier', async () => {
        const medication = await prisma.medication.create({ data: { userId: owner, substance: 'Barrier synthetic' } });
        auth.mockResolvedValue({ id: other });
        expect((await PUT(request('PUT', { medicationId: medication.id }))).status).toBe(404);
        auth.mockResolvedValue({ id: owner });
        await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: false } });
        const barrier = await PUT(request('PUT', { medicationId: medication.id }));
        expect(await barrier.json()).toEqual({ generation: 1 });
        await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: true } });
        for (const generation of [undefined, 0]) {
            const late = await POST(request('POST', { medicationId: medication.id, requestId: randomUUID(), generation, values }));
            expect(late.status).toBe(409);
            expect(await late.json()).toEqual({ error: 'generation_expired' });
        }
        expect((await POST(request('POST', { medicationId: medication.id, requestId: randomUUID(), generation: 1, values }))).status).toBe(201);
        await prisma.medication.delete({ where: { id: medication.id } });
    });

    it('serializes a legacy write racing a keyless barrier', async () => {
        const medication = await prisma.medication.create({ data: { userId: owner, substance: 'Race synthetic' } });
        const requestId = randomUUID();
        auth.mockResolvedValue({ id: owner });
        const [write, barrier] = await Promise.all([
            POST(request('POST', { medicationId: medication.id, requestId, values })),
            PUT(request('PUT', { medicationId: medication.id })),
        ]);
        expect(barrier.status).toBe(200);
        expect([201, 409]).toContain(write.status);
        expect(await prisma.medicationDose.count({ where: { userId: owner, requestId } })).toBe(write.status === 201 ? 1 : 0);
        const late = await POST(request('POST', { medicationId: medication.id, requestId: randomUUID(), values }));
        expect(late.status).toBe(409);
        await prisma.medication.delete({ where: { id: medication.id } });
    });

    it('isolates accounts, preserves corrections and exports history after consent withdrawal', async () => {
        auth.mockResolvedValue({ id: owner });
        const created = await POST(request('POST', { medicationId, requestId: randomUUID(), values }));
        expect(created.status).toBe(201);
        const dose = await created.json();
        const corrected = await PATCH(request('PATCH', { id: dose.id, revision: 1, values: { ...values, amount: 2 } }));
        expect(corrected.status).toBe(200);
        expect((await corrected.json()).revisions.map((revision: { amount: number }) => revision.amount)).toEqual([1, 2]);
        expect((await PATCH(request('PATCH', { id: dose.id, revision: 1, values }))).status).toBe(409);
        auth.mockResolvedValue({ id: other });
        expect((await GET(new Request(`http://localhost/api/medications/doses?medicationId=${medicationId}`))).status).toBe(404);
        expect((await PATCH(request('PATCH', { id: dose.id, revision: 2, values }))).status).toBe(404);
        expect((await buildUserExport(other)).medicationDoses).toEqual([]);
        await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: false } });
        auth.mockResolvedValue({ id: owner });
        expect((await PATCH(request('PATCH', { id: dose.id, revision: 2, values }))).status).toBe(403);
        const read = await GET(new Request(`http://localhost/api/medications/doses?medicationId=${medicationId}`));
        expect(read.status).toBe(200);
        expect((await read.json()).doses[0].revisions).toHaveLength(2);
        const exported = await buildUserExport(owner);
        expect(exported.medicationDoses[0].revisions).toHaveLength(2);
        await importUserData(other, JSON.parse(JSON.stringify(exported)));
        const imported = await buildUserExport(other);
        expect(imported.medications).toHaveLength(1);
        expect(imported.medicationDoses).toHaveLength(1);
        expect(imported.medicationDoses[0]).toMatchObject({ userId: other, medicationId: imported.medications[0].id });
        expect(imported.medicationDoses[0].id).not.toBe(dose.id);
        expect(imported.medicationDoses[0].revisions.map(revision => revision.amount)).toEqual([1, 2]);
    });
});
