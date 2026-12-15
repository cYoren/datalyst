import { NextResponse } from 'next/server';

// The key used to be accepted as this path segment. A URL is written to request logs,
// proxy logs, browser history and the configuration a third-party connector saves, so
// a credential there must be treated as leaked. The header transport (/api/mcp with
// `Authorization: Bearer <key>`) is the only one; this route stays to answer the old
// form with a refusal instead of a session, so a recovered URL gets a diagnosis and
// no data.
export const dynamic = 'force-dynamic';

const keyInUrl = () =>
    NextResponse.json(
        { error: 'key_in_url' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );

export function POST() {
    return keyInUrl();
}

export function GET() {
    return keyInUrl();
}

export const DELETE = GET;
