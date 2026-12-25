import { withSentryConfig } from '@sentry/nextjs/config';

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Let phones on the same Wi-Fi or tailnet load the dev server (npm run dev:preview).
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '100.*.*.*', '*.local'],
  // Prisma ships a workerd build; bundling it would hide that build from Cloudflare.
  serverExternalPackages: ['@prisma/client', '.prisma/client'],
  // pg only requires pg-cloudflare on Workers, so the file tracer misses it.
  outputFileTracingIncludes: { '/**': ['./node_modules/pg-cloudflare/dist/**'] },
  // Optimize heavy package imports for better tree-shaking
  experimental: {
    optimizePackageImports: ['lucide-react', 'date-fns', 'recharts'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
    ],
    // Use modern image formats for better compression
    formats: ['image/avif', 'image/webp'],
  },
  // www is canonical (src/lib/brand.ts); Vercel did this at the domain level.
  async redirects() {
    return [{
      source: '/:path*',
      has: [{ type: 'host', value: 'datalyst.one' }],
      destination: 'https://www.datalyst.one/:path*',
      permanent: true,
    }];
  },
  // A shared timeline is readable only by whoever holds the link: no crawler may keep it, no
  // proxy may cache it, and the referrer is not sent on to anyone the reader clicks through to.
  async headers() {
    return [
      {
        source: '/share/timeline/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, max-age=0' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
      {
        source: '/share/card/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, max-age=0' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
      {
        // Public condition guides and published study reports can be cached at the edge while
        // still varying on language/cookie when the visitor switches locale.
        source: '/conditions/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, s-maxage=3600, stale-while-revalidate=86400' },
          { key: 'Vary', value: 'Accept-Language, Cookie' },
        ],
      },
      {
        source: '/studies/report/:uid*',
        headers: [
          { key: 'Cache-Control', value: 'public, s-maxage=300, stale-while-revalidate=3600' },
          { key: 'Vary', value: 'Accept-Language, Cookie' },
        ],
      },
      {
        // Default safety net: private user API responses never enter shared caches.
        // Public API endpoints (/api/openapi.json, /api/v1/protocols) explicitly opt in.
        source: '/api/((?!openapi\\.json|v1/protocols|og/card/).*)',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
    ];
  },
  // Remove console.logs in production for smaller bundle
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
};

export default withSentryConfig(nextConfig, {
    org: process.env.SENTRY_ORG || 'medhub-ba',
    project: process.env.SENTRY_PROJECT || 'datalyst',
    silent: false,
    widenClientFileUpload: true,
    sourcemaps: { disable: false },
    telemetry: false,
});
