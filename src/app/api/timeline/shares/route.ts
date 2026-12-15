import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { checkSubjectRateLimit } from '@/lib/rate-limit';
import { timelineShareInput } from '@/lib/timeline-share';
import { createTimelineShare, listTimelineShares } from '@/services/timeline-share.service';
import { prisma } from '@/lib/prisma';

const CREATE_LIMIT = 10;

const response = (body: unknown, status = 200) => NextResponse.json(body, {
    status, headers: { 'Cache-Control': 'no-store' },
});

/** GET /api/timeline/shares: the signed-in owner's links, never the token or its hash. */
export async function GET() {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return response({ error: 'unauthorized' }, 401);
        return response({ shares: await listTimelineShares(user.id) });
    } catch {
        return response({ error: 'unavailable' }, 500);
    }
}

/**
 * POST /api/timeline/shares: create a link.
 *
 * The token is in this response and nowhere else. Nothing about the request
 * decides whose record is shared: the owner is the session, always.
 */
export async function POST(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return response({ error: 'unauthorized' }, 401);

        const body = timelineShareInput.safeParse(await request.json().catch(() => null));
        if (!body.success) return response({ error: 'invalid' }, 400);

        const limit = await checkSubjectRateLimit(`timeline-share-create:${user.id}`, CREATE_LIMIT);
        if (!limit.allowed) return response({ error: 'rate_limited', retryAfterSeconds: limit.resetSeconds }, 429);

        const profile = await prisma.user.findUnique({
            where: { id: user.id },
            select: { healthDataConsent: true },
        });
        if (!profile?.healthDataConsent) return response({ error: 'consent_required' }, 403);

        // The cap is enforced inside the create, in one transaction, so two requests racing here
        // cannot both pass a count and both insert.
        const created = await createTimelineShare(user.id, body.data);
        if (!created.ok) return response({ error: 'too_many_shares' }, 409);
        return response({ token: created.token, share: created.share }, 201);
    } catch {
        return response({ error: 'unavailable' }, 500);
    }
}
