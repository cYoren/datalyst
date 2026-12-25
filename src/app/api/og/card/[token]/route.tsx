/**
 * Dynamic Open Graph image for public result cards.
 *
 * Reads the same stored summary the page shows and renders only that: no raw entries,
 * no correlation text and no tracker names unless the owner opted in.
 */

import { ImageResponse } from 'next/og';
import { shareCardView } from '@/lib/share-card';
import { allowPublicShareCardRead, findPublicShareCard } from '@/services/share-card.service';
import { callerAddress, hashShareToken, isShareToken } from '@/lib/timeline-share';
import { getI18n } from '@/i18n/server';
import { canonicalUrl } from '@/lib/brand';

export const runtime = 'nodejs';

interface RouteParams {
    params: Promise<{ token: string }>;
}

const NOINDEX = { 'X-Robots-Tag': 'noindex, nofollow, noarchive' };

export async function GET(request: Request, { params }: RouteParams) {
    const { token } = await params;
    if (!isShareToken(token)) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store', ...NOINDEX } });

    if (!(await allowPublicShareCardRead(callerAddress(request.headers)))) {
        return new Response('Too many requests', {
            status: 429,
            headers: { 'Cache-Control': 'no-store', 'Retry-After': '60', ...NOINDEX },
        });
    }

    const card = await findPublicShareCard(token);
    if (!card) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store', ...NOINDEX } });

    const { locale, t } = await getI18n();

    // Always revalidate at the origin so revocation, expiry and consent withdrawal are seen
    // immediately. The locale is part of the validator and the response varies on it.
    const etag = `"${hashShareToken(token).slice(0, 16)}-${card.createdAt.getTime()}-${locale}"`;
    const cacheHeaders = {
        'Cache-Control': 'public, max-age=0, s-maxage=0, must-revalidate',
        ETag: etag,
        Vary: 'Accept-Language, Cookie, X-Datalyst-Locale',
        ...NOINDEX,
    };
    if (request.headers.get('if-none-match') === etag) {
        return new Response(null, { status: 304, headers: cacheHeaders });
    }

    const view = shareCardView(card.payload, t);
    const tone = card.payload.kind === 'correlation' ? '#5ed3b5' : '#ffd166';

    return new ImageResponse(
        (
            <div
                style={{
                    height: '100%',
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#0f172a',
                    backgroundImage: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                    fontFamily: 'system-ui, sans-serif',
                    padding: 64,
                    gap: 18,
                }}
            >
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 6,
                        background: 'linear-gradient(90deg, #8b5cf6 0%, #6366f1 100%)',
                    }}
                />

                <div style={{ fontSize: 22, fontWeight: 600, color: '#a78bfa' }}>{view.badge}</div>

                <div style={{ fontSize: 52, fontWeight: 800, color: tone, textAlign: 'center', maxWidth: 1000, lineHeight: 1.15 }}>
                    {view.headline}
                </div>

                <div style={{ fontSize: 24, color: '#cbd5e1', textAlign: 'center', maxWidth: 980, lineHeight: 1.35 }}>
                    {view.sentence}
                </div>

                <div style={{ display: 'flex', gap: 56, marginTop: 8 }}>
                    {view.stats.map((stat) => (
                        <div key={stat.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                            <div style={{ fontSize: 16, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1 }}>
                                {stat.label}
                            </div>
                            <div style={{ fontSize: 32, fontWeight: 700, color: 'white' }}>{stat.value}</div>
                        </div>
                    ))}
                </div>

                <div
                    style={{
                        position: 'absolute',
                        bottom: 32,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        color: '#64748b',
                        fontSize: 18,
                    }}
                >
                    <span>{`Datalyst · ${t('share.cta.trackFree')} · ${canonicalUrl('/').replace(/^https?:\/\//, '')}`}</span>
                </div>
            </div>
        ),
        {
            width: 1200,
            height: 630,
            headers: cacheHeaders,
        }
    );
}
