import { NextResponse } from 'next/server';
import { StatsService } from '@/services/stats.service';
import { getI18n } from '@/i18n/server';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/prisma';

// Cache duration: 1 hour
const CACHE_DURATION_MS = 60 * 60 * 1000;

export async function GET() {
    try {
        const supabase = await createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // The cache stores the medication labels in the reader's language, so the locale is part
        // of the version it is compared against: a language change has to recompute once instead
        // of serving English names to a Portuguese account.
        const { locale, t } = await getI18n();

        // Check for cached insights
        const cached = await prisma.insightsCache.findUnique({
            where: { userId: user.id }
        });

        const now = new Date();
        const cachedSourceVersion = (cached?.data as { sourceVersion?: string } | null)?.sourceVersion;

        // Return cached data if still valid
        if (cached && cached.expiresAt > now) {
            return NextResponse.json({
                correlations: Array.isArray((cached.data as { correlations?: unknown }).correlations)
                    ? (cached.data as { correlations: unknown[] }).correlations
                    : [],
                generatedAt: cached.createdAt,
                cached: true
            });
        }

        const sourceVersion = await StatsService.getInsightsSourceVersion(user.id);
        const cacheVersion = `${sourceVersion}:${locale}`;
        // A stale TTL is not a reason to recompute unchanged inputs.
        if (cached && cachedSourceVersion === cacheVersion) {
            return NextResponse.json({
                correlations: Array.isArray((cached.data as { correlations?: unknown }).correlations)
                    ? (cached.data as { correlations: unknown[] }).correlations
                    : [],
                generatedAt: cached.createdAt,
                cached: true
            });
        }

        if (sourceVersion.startsWith('0:')) {
            return NextResponse.json({ correlations: [], generatedAt: cached?.createdAt ?? now, cached: Boolean(cached) });
        }

        // Calculate fresh correlations
        const correlations = await StatsService.calculateGlobalCorrelations(user.id, t);
        const topCorrelations = correlations.slice(0, 10);

        // Store in cache (upsert), stamped with the same version that was compared above.
        const expiresAt = new Date(now.getTime() + CACHE_DURATION_MS);

        await prisma.insightsCache.upsert({
            where: { userId: user.id },
            update: {
                data: { correlations: topCorrelations, sourceVersion: cacheVersion },
                createdAt: now,
                expiresAt
            },
            create: {
                userId: user.id,
                data: { correlations: topCorrelations, sourceVersion: cacheVersion },
                expiresAt
            }
        });

        return NextResponse.json({
            correlations: topCorrelations,
            generatedAt: now,
            cached: false
        });
    } catch (error) {
        console.error('Error generating insights:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}

// POST endpoint to force cache refresh
export async function POST() {
    try {
        const supabase = await createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Calculate fresh correlations
        const { locale, t } = await getI18n();
        const sourceVersion = await StatsService.getInsightsSourceVersion(user.id);
        const cacheVersion = `${sourceVersion}:${locale}`;
        const correlations = await StatsService.calculateGlobalCorrelations(user.id, t);
        const topCorrelations = correlations.slice(0, 10);

        // Store fresh cache
        const now = new Date();
        const expiresAt = new Date(now.getTime() + CACHE_DURATION_MS);

        await prisma.insightsCache.upsert({
            where: { userId: user.id },
            update: { data: { correlations: topCorrelations, sourceVersion: cacheVersion }, createdAt: now, expiresAt },
            create: { userId: user.id, data: { correlations: topCorrelations, sourceVersion: cacheVersion }, expiresAt }
        });

        return NextResponse.json({
            correlations: topCorrelations,
            generatedAt: now,
            cached: false,
            message: 'Cache refreshed'
        });
    } catch (error) {
        console.error('Error refreshing insights:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
