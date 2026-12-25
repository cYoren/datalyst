import { NextResponse } from 'next/server';
import { HabitService } from '@/services/habit.service';
import { updateHabitSchema } from '@/lib/validations';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { idParamsSchema } from '@/lib/api-schemas';
import { invalidInputResponse, parseJsonBody, parseRouteParams } from '@/lib/api-validation';
import { ServiceError } from '@/lib/error-utils';

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const parsedParams = await parseRouteParams(params, idParamsSchema);
        if (!parsedParams.success) return invalidInputResponse(parsedParams.error);
        const { id } = parsedParams.data;
        const habit = await HabitService.getHabitById(user.id, id);
        if (!habit) {
            return NextResponse.json({ error: 'Habit not found' }, { status: 404 });
        }
        return NextResponse.json(habit);
    } catch {
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const parsedParams = await parseRouteParams(params, idParamsSchema);
        if (!parsedParams.success) return invalidInputResponse(parsedParams.error);
        const { id } = parsedParams.data;
        const parsedBody = await parseJsonBody(request, updateHabitSchema);
        if (!parsedBody.success) return invalidInputResponse(parsedBody.error);
        const body = parsedBody.data;

        const habit = await HabitService.updateHabit(user.id, id, body);
        return NextResponse.json(habit);
    } catch (error) {
        if (error instanceof ServiceError) {
            return NextResponse.json({ error: error.message }, { status: error.status });
        }
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const parsedParams = await parseRouteParams(params, idParamsSchema);
        if (!parsedParams.success) return invalidInputResponse(parsedParams.error);
        const { id } = parsedParams.data;
        await HabitService.deleteHabit(user.id, id);
        return NextResponse.json({ success: true });
    } catch {
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
