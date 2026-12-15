import { NextRequest, NextResponse } from 'next/server';
import { purgeRetention } from '@/lib/retention';
import { safeEqual } from '@/lib/constant-time';

export const runtime = 'nodejs';

// The secret travels in the Authorization header only. It used to be accepted from
// `?secret=` too, which wrote it into access logs, proxy logs and browser history, and
// from GET, which a link or a prefetch can trigger. Neither is a transport for a secret.
const authorize = (request: NextRequest) => {
    const secret = process.env.RETENTION_TASK_SECRET;
    if (!secret) return false;
    const authHeader = request.headers.get('authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) return false;
    return safeEqual(authHeader.slice('Bearer '.length), secret);
};

export async function POST(request: NextRequest) {
    if (!authorize(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    try {
        const result = await purgeRetention();
        return NextResponse.json(result);
    } catch (error) {
        console.error('Retention purge failed:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
