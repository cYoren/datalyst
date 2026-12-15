import { z } from 'zod';
import { MAX_WRITES_PER_REQUEST, isCalendarDate } from './app-api';

const calendarDate = z.string().refine(isCalendarDate, 'Expected YYYY-MM-DD calendar date');
export const routeIdSchema = z.string().min(1).max(200);

export const nativeSessionSchema = z.object({
    accessToken: z.string().min(1),
    refreshToken: z.string().min(1),
});

export const idParamsSchema = z.object({ id: routeIdSchema });
export const trialIdParamsSchema = z.object({ trialId: routeIdSchema });

export const studyPublicationQuerySchema = z.object({
    job: z.enum(['tick', 'daily']),
});

const queryDate = z.string().min(1).refine((value) => Number.isFinite(new Date(value).getTime()), 'Invalid date');

export const entriesQuerySchema = z.object({
    startDate: queryDate,
    endDate: queryDate,
});

export const experimentListQuerySchema = z.object({
    status: z.enum(['PLANNING', 'ACTIVE', 'COMPLETED', 'ARCHIVED']).optional(),
});

export const activeAssignmentQuerySchema = z.object({ date: calendarDate.optional() });
export const searchQuerySchema = z.object({ q: z.string().max(200).optional() });
export const medicationIdQuerySchema = z.object({ medicationId: z.string().min(1).max(100) });

export const activityQuerySchema = z.object({
    days: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().finite()).transform((days) => Math.min(Math.max(Math.floor(days), 14), 366)).optional().default(14),
});

export const todayQuerySchema = z.object({ date: calendarDate.optional() });

export const logComplianceSchema = z.object({
    experimentId: z.string().min(1).max(200),
    followedAssignment: z.boolean(),
    numericValue: z.number().finite(),
    date: calendarDate,
});

export const userPatchSchema = z.object({
    onboardingCompleted: z.boolean().optional(),
    timezone: z.string().min(1).max(100).optional(),
    locale: z.string().min(1).max(20).optional(),
    theme: z.enum(['LIGHT', 'DARK', 'SYSTEM']).optional(),
    name: z.string().max(200).nullable().optional(),
    healthDataConsent: z.boolean().optional(),
});

export const userDeleteSchema = z.object({ confirm: z.literal('DELETE') });

export const timelineQuerySchema = z.object({
    from: z.string().refine((value) => Number.isFinite(new Date(value).getTime()), 'Invalid date').optional(),
    to: z.string().refine((value) => Number.isFinite(new Date(value).getTime()), 'Invalid date').optional(),
    kind: z.enum(['all', 'medication', 'lab', 'tracker']).optional(),
});

export const appValuesQuerySchema = z.object({
    from: calendarDate,
    to: calendarDate,
});

const appValueItemSchema = z.object({
    date: z.string().refine(isCalendarDate, 'Each value needs date as YYYY-MM-DD.'),
    variableKey: z.string().min(1),
    value: z.number().finite(),
});

const appValueListSchema = z.array(appValueItemSchema).min(1).max(MAX_WRITES_PER_REQUEST);

export const appValuesWriteSchema = z.union([
    appValueListSchema,
    z.object({ values: appValueListSchema }),
]).transform((body) => Array.isArray(body) ? body : body.values);

export const appValueDeleteSchema = z.object({
    date: z.string().refine(isCalendarDate, 'Send date as YYYY-MM-DD.'),
    variableKey: z.string().min(1),
});
