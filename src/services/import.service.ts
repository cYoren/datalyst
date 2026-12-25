import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { medicationImport } from '@/lib/medications';
import { isProUser } from '@/lib/billing/entitlement.server';
import { assertTrackerCapacity } from '@/lib/billing/caps.server';

/**
 * Imports trackers and their entries from a Datalyst export file
 * (GET /api/user/export), so data moves freely between self-hosted and Cloud.
 * Trackers, entries and medication records are imported; experiments, studies and AI cache are not.
 */
const subSchema = z.object({
    id: z.string(),
    name: z.string().min(1).max(100),
    type: z.enum(['NUMERIC', 'SCALE_0_10', 'BOOLEAN', 'CATEGORY']),
    unit: z.string().max(50).nullish(),
    prompt: z.string().max(500).nullish(),
    goalDirection: z.enum(['HIGHER_BETTER', 'LOWER_BETTER', 'NEUTRAL']).optional(),
    metadata: z.unknown().optional(),
    order: z.number().int().optional(),
    active: z.boolean().optional(),
});

const habitSchema = z.object({
    id: z.string(),
    name: z.string().min(1).max(100),
    description: z.string().max(500).nullish(),
    color: z.string().max(20).optional(),
    icon: z.string().max(20).optional(),
    scheduleType: z.enum(['DAILY', 'WEEKLY', 'ADHOC']).optional(),
    scheduleDays: z.array(z.number().int().min(0).max(6)).optional(),
    timeBlock: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'ANYTIME']).optional(),
    rank: z.number().int().optional(),
    archived: z.boolean().optional(),
    subvariables: z.array(subSchema).max(50),
});

const entrySchema = z.object({
    habitId: z.string(),
    timestamp: z.coerce.date().optional(),
    logicalDate: z.coerce.date(),
    note: z.string().max(2000).nullish(),
    source: z.string().max(40).nullish(),
    subvariableEntries: z.array(z.object({
        subvariableId: z.string(),
        numericValue: z.number().finite(),
        rawValue: z.string().max(500).nullish(),
    })).max(50),
});

const exportedDate = z.string().datetime({ offset: true }).transform(value => new Date(value));
const importedDoseValues = z.object({
    status: z.enum(['taken', 'skipped', 'missed']),
    occurredAt: exportedDate,
    timeZone: z.string().min(1).max(100).refine((zone) => {
        try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true; } catch { return false; }
    }),
    amount: z.number().finite().positive().max(1_000_000_000).nullable(),
    unit: z.string().trim().min(1).max(50).nullable(),
}).refine(v => (v.amount === null) === (v.unit === null) && (v.status === 'taken' || v.amount === null));
const importedRevision = z.object({ revision: z.number().int().positive(), createdAt: exportedDate }).and(importedDoseValues);
const importedDose = z.object({
    medicationId: z.string().min(1).max(100), revision: z.number().int().positive(),
    createdAt: exportedDate, updatedAt: exportedDate,
    revisions: z.array(importedRevision).min(1).max(1000),
    // What the dose took off the medication's supply. The imported supply count already reflects
    // it, so a later correction must give it back. Older exports lack it: unknown, left null.
    supplyConsumed: z.number().finite().min(0).max(1_000_000_000).nullish(),
}).and(importedDoseValues).refine(dose => {
    const last = dose.revisions.at(-1);
    return dose.revision === dose.revisions.length && dose.revisions.every((revision, i) => revision.revision === i + 1)
        && last?.status === dose.status && last.occurredAt.getTime() === dose.occurredAt.getTime()
        && last.timeZone === dose.timeZone && last.amount === dose.amount && last.unit === dose.unit;
}, 'Dose history does not match the current revision');

export const importFileSchema = z.object({
    habits: z.array(habitSchema).max(500),
    entries: z.array(entrySchema).max(200_000),
    medications: z.array(medicationImport.and(z.object({ id: z.string().min(1).max(100).optional() }))).max(1000).optional(),
    medicationDoses: z.array(importedDose).max(200_000).optional(),
}).superRefine((data, ctx) => {
    const ids = (data.medications ?? []).flatMap(m => m.id ? [m.id] : []);
    const idSet = new Set(ids);
    if (idSet.size !== ids.length || (data.medicationDoses ?? []).some(d => !idSet.has(d.medicationId))) {
        ctx.addIssue({ code: 'custom', message: 'Dose history requires unique medication IDs in the same export' });
    }
});

export type ImportResult = { trackers: number; entries: number; medications: number };
export class HealthConsentRequired extends Error {}

export async function importUserData(userId: string, input: unknown): Promise<ImportResult> {
    const data = importFileSchema.parse(input);
    const isPro = await isProUser(userId);
    const addingActive = data.habits.filter((habit) => habit.archived !== true).length;

    return prisma.$transaction(async (tx) => {
        if (addingActive > 0) await assertTrackerCapacity(tx, userId, { adding: addingActive, isPro });
        if (data.medications?.length) {
            const profile = await tx.$queryRaw<Array<{ healthDataConsent: boolean }>>`SELECT "healthDataConsent" FROM "User" WHERE id = ${userId} FOR UPDATE`;
            if (!profile[0]?.healthDataConsent) throw new HealthConsentRequired();
            const ids = new Map<string, string>();
            for (const medication of data.medications) {
                const { id, ...fields } = medication;
                const created = await tx.medication.create({ data: { ...fields, userId }, select: { id: true } });
                if (id) ids.set(id, created.id);
            }
            for (const dose of data.medicationDoses ?? []) {
                const { medicationId, revisions, ...fields } = dose;
                await tx.medicationDose.create({ data: {
                    ...fields, medicationId: ids.get(medicationId)!, userId,
                    revisions: { create: revisions },
                } });
            }
        }
        const habitIds = new Map<string, string>();
        const subIds = new Map<string, string>();

        for (const habit of data.habits) {
            const created = await tx.habit.create({
                data: {
                    userId,
                    name: habit.name,
                    description: habit.description ?? null,
                    color: habit.color,
                    icon: habit.icon,
                    scheduleType: habit.scheduleType,
                    scheduleDays: habit.scheduleDays,
                    timeBlock: habit.timeBlock,
                    rank: habit.rank,
                    archived: habit.archived,
                    subvariables: {
                        create: habit.subvariables.map((sub) => ({
                            name: sub.name,
                            type: sub.type,
                            unit: sub.unit ?? null,
                            prompt: sub.prompt ?? null,
                            goalDirection: sub.goalDirection,
                            metadata: JSON.stringify(sub.metadata ?? {}),
                            order: sub.order,
                            active: sub.active,
                        })),
                    },
                },
                include: { subvariables: { select: { id: true, order: true, name: true } } },
            });
            habitIds.set(habit.id, created.id);
            // Match new subvariables back by name + order (both copied verbatim above).
            for (const sub of habit.subvariables) {
                const match = created.subvariables.find((s) => s.name === sub.name && s.order === (sub.order ?? 0));
                if (match) subIds.set(sub.id, match.id);
            }
        }

        let entries = 0;
        for (const entry of data.entries) {
            const habitId = habitIds.get(entry.habitId);
            if (!habitId) continue;
            const values = entry.subvariableEntries
                .map((v) => ({ ...v, subvariableId: subIds.get(v.subvariableId) }))
                .filter((v): v is typeof v & { subvariableId: string } => Boolean(v.subvariableId));
            await tx.habitEntry.create({
                data: {
                    userId,
                    habitId,
                    timestamp: entry.timestamp,
                    logicalDate: entry.logicalDate,
                    note: entry.note ?? null,
                    source: entry.source ?? null,
                    subvariableEntries: {
                        create: values.map((v) => ({
                            subvariableId: v.subvariableId,
                            numericValue: v.numericValue,
                            rawValue: v.rawValue ?? null,
                        })),
                    },
                },
            });
            entries++;
        }

        return { trackers: habitIds.size, entries, medications: data.medications?.length ?? 0 };
    }, { timeout: 120_000 });
}
