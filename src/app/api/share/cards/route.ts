import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { checkSubjectRateLimit } from '@/lib/rate-limit';
import { shareCardInput } from '@/lib/share-card';
import { createShareCard, listShareCards } from '@/services/share-card.service';

const CREATE_LIMIT = 20;

const response = (body: unknown, status = 200) => NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
});

/** GET /api/share/cards: the signed-in owner's cards, never the token or its hash. */
export async function GET() {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return response({ error: 'unauthorized' }, 401);
        return response({ cards: await listShareCards(user.id) });
    } catch {
        return response({ error: 'unavailable' }, 500);
    }
}

/**
 * POST /api/share/cards: create a public share card for the signed-in person.
 *
 * The request chooses only the kind, whether tracker names are included and the expiry.
 * The summary is built on the server from the owner's own data; raw values and notes never
 * enter the card.
 */
export async function POST(request: Request) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return response({ error: 'unauthorized' }, 401);

        const body = shareCardInput.safeParse(await request.json().catch(() => null));
        if (!body.success) return response({ error: 'invalid' }, 400);

        const limit = await checkSubjectRateLimit(`share-card-create:${user.id}`, CREATE_LIMIT);
        if (!limit.allowed) return response({ error: 'rate_limited', retryAfterSeconds: limit.resetSeconds }, 429);

        const profile = await prisma.user.findUnique({
            where: { id: user.id },
            select: { healthDataConsent: true },
        });
        if (!profile?.healthDataConsent) return response({ error: 'consent_required' }, 403);

        const created = await createShareCard(user.id, body.data);
        if (!created.ok) return response({ error: created.reason }, 409);
        return response({ token: created.token, card: created.card }, 201);
    } catch {
        return response({ error: 'unavailable' }, 500);
    }
}
