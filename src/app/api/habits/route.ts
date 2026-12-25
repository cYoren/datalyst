import { NextResponse } from 'next/server';
import { HabitService } from '@/services/habit.service';
import { createHabitSchema, createSubvariableSchema } from '@/lib/validations';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { z } from 'zod';
import { internalApiErrorResponse } from '@/lib/apiErrors';
import { ServiceError } from '@/lib/error-utils';

const createHabitBodySchema = createHabitSchema.extend({
    subvariables: z.array(createSubvariableSchema.omit({ habitId: true })).optional(),
    templateId: z.string().optional(),
    // The HABIT_TEMPLATES id this tracker came from, so the app can offer the questions left out
    // on day one even if the person renames the tracker.
    templateOrigin: z.string().max(100).optional(),
});

export async function GET() {
    try {
        const user = await getAuthenticatedUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const habits = await HabitService.getUserHabits(user.id);
        return NextResponse.json(habits);
    } catch (error) {
        return internalApiErrorResponse(error, 'fetch trackers');
    }
}


export async function POST(request: Request) {
    try {
        const user = await getAuthenticatedUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const json = await request.json();
        const body = createHabitBodySchema.parse(json);

        const habit = await HabitService.createHabit(user.id, {
            ...body,
            subvariables: body.subvariables || []
        });

        return NextResponse.json(habit, { status: 201 });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json({ error: error.issues }, { status: 400 });
        }
        if (error instanceof ServiceError) {
            return NextResponse.json({ error: error.message, ...(error.status === 403 ? { code: 'plan_limit' } : {}) }, { status: error.status });
        }
        return internalApiErrorResponse(error, 'create tracker');
    }
}
