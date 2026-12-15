import { NextResponse } from 'next/server';
import { z } from 'zod';

export const routeIdSchema = z.string().min(1).max(200);

export function invalidInputResponse(error: z.ZodError) {
    return NextResponse.json(
        {
            error: error.issues[0]?.message ?? 'Invalid request input',
            code: 'invalid_input',
            issues: error.issues,
        },
        { status: 400 },
    );
}

export async function parseJsonBody<T>(request: Request, schema: z.ZodType<T>) {
    return schema.safeParse(await request.json().catch(() => null));
}

export function parseQuery<T>(request: Request, schema: z.ZodType<T>) {
    return schema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
}

export async function parseRouteParams<T>(params: Promise<unknown>, schema: z.ZodType<T>) {
    return schema.safeParse(await params);
}
