import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';

const unavailableCodes = new Set(['P1001', 'P1002', 'P1017', 'P2021', 'P2022', 'P2023']);

/** Return a correlation ID without exposing exception messages or user data. */
export function internalApiErrorResponse(error: unknown, operation: string): NextResponse {
    const requestId = randomUUID();
    const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
        ? error.code : undefined;
    const schemaMismatch = code === 'P2021' || code === 'P2022';
    const unavailable = (code !== undefined && unavailableCodes.has(code)) ||
        (error instanceof Error && error.name === 'PrismaClientInitializationError');
    // Error messages may contain personal data or connection strings; do not log them.
    console.error('API request failed', { requestId, operation, code });
    return NextResponse.json({
        error: schemaMismatch ? 'The database schema is out of date.' : unavailable
            ? 'The database is temporarily unavailable.' : 'Internal Server Error',
        ...(unavailable && { code: schemaMismatch ? 'DATABASE_SCHEMA_OUTDATED' : 'DATABASE_UNAVAILABLE' }),
        requestId,
    }, { status: unavailable ? 503 : 500 });
}
