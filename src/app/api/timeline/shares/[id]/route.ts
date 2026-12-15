import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { revokeTimelineShare } from '@/services/timeline-share.service';

/** DELETE /api/timeline/shares/:id revokes a link on the next request. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const user = await getAuthenticatedUser();
        if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

        const { id } = await params;
        const revoked = await revokeTimelineShare(user.id, id);
        if (!revoked) return NextResponse.json({ error: 'not_found' }, { status: 404 });
        return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
    } catch {
        return NextResponse.json({ error: 'unavailable' }, { status: 500 });
    }
}
