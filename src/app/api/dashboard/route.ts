import { after, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/ensure-user';
import { HabitService } from '@/services/habit.service';
import { DashboardService } from '@/services/dashboard.service';
import { StatsService } from '@/services/stats.service';
import { getI18n } from '@/i18n/server';
import { prisma } from '@/lib/prisma';
import { internalApiErrorResponse } from '@/lib/apiErrors';

// Cache duration for insights: 1 hour
const CACHE_DURATION_MS = 60 * 60 * 1000;

export async function GET() {
    try {
        const userObj = await getAuthenticatedUser();

        if (!userObj) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const userId = userObj.id;
        const { locale, t } = await getI18n();

        // Fetch core data in parallel - don't wait for insights
        const [
            habits,
            weeklyCompletion,
            dailyProgress,
            weeklySummary,
            totalLoggingDays,
            currentStreak,
            user,
            cachedInsights,
            readiness,
        ] = await Promise.all([
            HabitService.getUserHabits(userId),
            DashboardService.getCompletionRate(userId, 7),
            DashboardService.getDailyProgress(userId),
            DashboardService.getWeeklySummary(userId),
            DashboardService.getTotalLoggingDays(userId),
            DashboardService.calculateUserStreak(userId),
            prisma.user.findUnique({
                where: { id: userId },
                select: { email: true, name: true }
            }),
            prisma.insightsCache.findUnique({ where: { userId } }),
            // How close the nearest pairs are to a pattern, so the dashboard can
            // name them instead of counting days in general (ROADMAP.md W3).
            // A failure is null, not []: empty means "nothing logged yet", and telling
            // someone with 200 days of check-ins that they have logged nothing is the lie
            // W3 exists to remove.
            StatsService.getReadiness(userId, 2, t).catch((error) => {
                console.error('Readiness calculation failed:', error);
                return null;
            }),
        ]);

        const now = new Date();
        let insights: { correlations: unknown[]; generatedAt: Date; cached: boolean; loading?: boolean };

        // Check cache - if valid, use it
        const cachedSourceVersion = (cachedInsights?.data as { sourceVersion?: string } | null)?.sourceVersion;
        const insightsSourceVersion = cachedInsights && cachedInsights.expiresAt > now
            ? null
            : await StatsService.getInsightsSourceVersion(userId);
        // The cached correlations carry medication labels in the reader's language, so the version
        // they are compared against, and stored under, carries the locale as well.
        const cacheVersion = insightsSourceVersion === null ? null : `${insightsSourceVersion}:${locale}`;

        if (cachedInsights && cachedInsights.expiresAt > now) {
            insights = {
                correlations: Array.isArray((cachedInsights.data as { correlations?: unknown }).correlations)
                    ? (cachedInsights.data as { correlations: unknown[] }).correlations
                    : [],
                generatedAt: cachedInsights.createdAt,
                cached: true
            };
        } else if (insightsSourceVersion === null || insightsSourceVersion.startsWith('0:')) {
            insights = {
                correlations: [],
                generatedAt: cachedInsights?.createdAt ?? now,
                cached: Boolean(cachedInsights),
                loading: false,
            };
        } else if (cachedInsights && cachedSourceVersion === cacheVersion) {
            insights = {
                correlations: Array.isArray((cachedInsights.data as { correlations?: unknown }).correlations)
                    ? (cachedInsights.data as { correlations: unknown[] }).correlations
                    : [],
                generatedAt: cachedInsights.createdAt,
                cached: true,
            };
        } else {
            // Return empty insights immediately so page loads fast
            // Trigger background calculation
            insights = {
                correlations: [],
                generatedAt: now,
                cached: false,
                loading: true // Signal to client that insights are being calculated
            };

            // Background: Calculate and cache (fire and forget)
            after(async () => {
                try {
                    const correlations = await StatsService.calculateGlobalCorrelations(userId, t);
                    const topCorrelations = correlations.slice(0, 10);
                    const expiresAt = new Date(Date.now() + CACHE_DURATION_MS);

                    await prisma.insightsCache.upsert({
                        where: { userId },
                        update: { data: { correlations: topCorrelations, sourceVersion: cacheVersion }, createdAt: new Date(), expiresAt },
                        create: { userId, data: { correlations: topCorrelations, sourceVersion: cacheVersion }, expiresAt }
                    });
                } catch (err) {
                    console.error('Background insights calculation failed:', err);
                }
            });
        }

        return NextResponse.json({
            habits,
            stats: {
                weeklyCompletion,
                dailyProgress,
                weeklySummary,
                totalLoggingDays,
                currentStreak
            },
            insights,
            readiness,
            user
        });
    } catch (error) {
        return internalApiErrorResponse(error, 'fetch dashboard');
    }
}
