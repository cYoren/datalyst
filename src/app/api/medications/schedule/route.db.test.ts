// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';

const auth = vi.hoisted(() => vi.fn());
vi.mock('@/lib/ensure-user', () => ({ getAuthenticatedUser: auth }));
import { prisma } from '@/lib/prisma';
import { buildUserExport } from '@/services/export.service';
import { importUserData } from '@/services/import.service';
import { GET, POST, PUT } from './route';

describe.skipIf(process.env.MEDICATION_SCHEDULE_DB_TEST !== '1')('schedule history with PostgreSQL', () => {
    const suffix = randomUUID();
    const owner = `schedule-owner-${suffix}`;
    const other = `schedule-other-${suffix}`;
    let medicationId: string;
    const version = { effectiveDate: '2026-01-01', timeZone: 'America/New_York', weekdays: [0, 1, 2, 3, 4, 5, 6], times: ['08:00', '20:00'] };
    const read = (id: string) => new Request(`http://localhost/api/medications/schedule?medicationId=${id}`);
    const write = (body: object) => new Request('http://localhost/api/medications/schedule', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ generation: 0, ...body }) });
    const fence = (id: string) => new Request('http://localhost/api/medications/schedule', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ medicationId: id }) });

    beforeAll(async () => {
        await prisma.user.createMany({ data: [{ id: owner, email: `${owner}@example.invalid`, healthDataConsent: true }, { id: other, email: `${other}@example.invalid`, healthDataConsent: true }] });
        medicationId = (await prisma.medication.create({ data: { userId: owner, substance: 'Synthetic schedule', schedule: 'Existing note' } })).id;
    });
    afterAll(async () => {
        await prisma.user.deleteMany({ where: { id: { in: [owner, other] } } });
        await prisma.$disconnect();
    });

    it('isolates accounts and serializes concurrent updates without overwriting notes', async () => {
        auth.mockResolvedValue({ id: other });
        expect((await GET(read(medicationId))).status).toBe(404);
        expect((await PUT(fence(medicationId))).status).toBe(404);
        expect((await POST(write({ medicationId, expectedLength: 0, version }))).status).toBe(404);
        auth.mockResolvedValue({ id: owner });
        const results = await Promise.all([POST(write({ medicationId, expectedLength: 0, version })), POST(write({ medicationId, expectedLength: 0, version }))]);
        expect(results.map(item => item.status).sort()).toEqual([201, 409]);
        const changed = { ...version, effectiveDate: '2026-04-01', times: ['09:00'] };
        expect((await POST(write({ medicationId, expectedLength: 1, version: changed }))).status).toBe(201);
        expect((await POST(write({ medicationId, expectedLength: 2, version }))).status).toBe(400);
        const record = await prisma.medication.findUniqueOrThrow({ where: { id: medicationId } });
        expect(record.schedule).toBe('Existing note');
        expect(record.scheduleHistory).toEqual([version, changed]);
    });

    it('invalidates delayed writes even after consent is withdrawn', async () => {
        auth.mockResolvedValue({ id: owner });
        await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: false } });
        expect((await PUT(fence(medicationId))).status).toBe(200);
        await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: true } });
        const stopped = { ...version, effectiveDate: '2026-05-01', weekdays: [], times: [] };
        expect((await POST(write({ medicationId, expectedLength: 2, version: stopped }))).status).toBe(409);
        expect((await POST(write({ medicationId, expectedLength: 2, generation: 1, version: stopped }))).status).toBe(201);
        expect((await GET(read(medicationId)).then(response => response.json())).history).toHaveLength(3);
    });

    it('serializes a racing append and barrier and rejects all later stale appends', async () => {
        auth.mockResolvedValue({ id: owner });
        const record = await prisma.medication.create({ data: { userId: owner, substance: 'Synthetic barrier race' } });
        const [append, barrier] = await Promise.all([
            POST(write({ medicationId: record.id, expectedLength: 0, version })),
            PUT(fence(record.id)),
        ]);
        expect(barrier.status).toBe(200);
        expect([201, 409]).toContain(append.status);
        const state = await GET(read(record.id)).then(response => response.json());
        expect(state.generation).toBe(1);
        expect(state.history).toHaveLength(append.status === 201 ? 1 : 0);
        const late = { ...version, effectiveDate: '2027-01-01' };
        expect((await POST(write({ medicationId: record.id, expectedLength: state.history.length, version: late }))).status).toBe(409);
        expect((await GET(read(record.id)).then(response => response.json())).history).toEqual(state.history);
    });

    it('allows reads but denies writes without consent and preserves schedules through export/import', async () => {
        auth.mockResolvedValue({ id: owner });
        await prisma.user.update({ where: { id: owner }, data: { healthDataConsent: false } });
        expect((await GET(read(medicationId))).status).toBe(200);
        expect((await POST(write({ medicationId, expectedLength: 3, generation: 1, version: { ...version, effectiveDate: '2027-01-01' } }))).status).toBe(403);
        const exported = await buildUserExport(owner);
        await importUserData(other, exported);
        const imported = await prisma.medication.findFirstOrThrow({ where: { userId: other, substance: 'Synthetic schedule' } });
        expect(imported.schedule).toBe('Existing note');
        expect(imported.scheduleHistory).toEqual((await GET(read(medicationId)).then(response => response.json())).history);
    });
});
