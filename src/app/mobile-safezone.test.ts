import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('mobile safe-area coverage', () => {
  it('keeps viewport-fit=cover on root layout, landing page, and native fallback shells', () => {
    expect(read('src/app/layout.tsx')).toContain('viewportFit: "cover"');
    expect(read('src/app/page.tsx')).toContain("viewportFit: 'cover'");
    expect(read('www/index.html')).toContain('viewport-fit=cover');
    expect(read('ios/App/App/public/index.html')).toContain('viewport-fit=cover');
    expect(read('android/app/src/main/assets/public/index.html')).toContain('viewport-fit=cover');
    expect(read('public/offline.html')).toContain('viewport-fit=cover');
  });

  it('preserves safe-area insets on the app shell across mobile, landscape, and tablet breakpoints', () => {
    const appLayout = read('src/app/(app)/layout.tsx');
    expect(appLayout).toContain('data-safe-area-top-shield');
    expect(appLayout).toContain('env(safe-area-inset-top)');
    expect(appLayout).toContain('env(safe-area-inset-bottom)');
    expect(appLayout).toContain('env(safe-area-inset-left)');
    expect(appLayout).toContain('env(safe-area-inset-right)');
    // Landscape phones (667-932px) and iPads hit sm: — never strip top/bottom safe areas there.
    expect(appLayout).not.toContain('sm:pt-0');
    expect(appLayout).not.toContain('sm:pb-0');
  });

  it('keeps modals, toasts, menus, cookie notices, auth, and landing clear of safe zones', () => {
    for (const rel of [
      'src/components/ui/Modal.tsx',
      'src/components/ui/Toast.tsx',
      'src/components/ui/UserMenu.tsx',
      'src/components/ui/CookieNotice.tsx',
      'src/app/(auth)/layout.tsx',
      'src/app/landing.module.css',
      'src/app/onboarding/page.tsx',
    ]) {
      const content = read(rel);
      expect(content, `${rel} must reference safe-area-inset`).toContain('safe-area-inset');
    }
  });

  it('protects every public and standalone route with safe-area padding', () => {
    const standalonePages = [
      'src/app/conditions/page.tsx',
      'src/app/conditions/[slug]/page.tsx',
      'src/app/connect/page.tsx',
      'src/app/contact/page.tsx',
      'src/app/cookies/page.tsx',
      'src/app/docs/agent-api/page.tsx',
      'src/app/extension/page.tsx',
      'src/app/privacy/page.tsx',
      'src/app/terms/page.tsx',
      'src/app/verify/page.tsx',
      'src/app/share/[slug]/page.tsx',
      'src/app/share/card/[token]/page.tsx',
      'src/app/share/timeline/[token]/page.tsx',
      'src/app/studies/report/[uid]/page.tsx',
    ];
    for (const rel of standalonePages) {
      const content = read(rel);
      expect(
        content.includes('safe-area-page') || content.includes('safe-area-inset'),
        `${rel} must apply safe-area insets`,
      ).toBe(true);
    }
  });

  it('declares performance indexes in Prisma schema and SQL migration', () => {
    const schema = read('prisma/schema.prisma');
    const migration = read('prisma/migrations/20261207120000_perf_missing_indexes/migration.sql');
    for (const idx of [
      'MedicationDose_userId_medicationId_occurredAt_idx',
      'StudyReceipt_uid_state_idx',
      'AppSessionLog_userId_timestamp_idx',
      'UserEvent_timestamp_idx',
      'ApiKeyEvent_createdAt_idx',
      'ApiKeyUsage_windowStart_idx',
      'ConnectCode_expiresAt_idx',
      'TimelineShare_revokedAt_idx',
      'InsightsCache_expiresAt_idx',
    ]) {
      expect(migration).toContain(idx);
    }
    expect(schema).toContain('@@index([userId, medicationId, occurredAt])');
    expect(schema).toContain('@@index([uid, state])');
    expect(schema).toContain('@@index([userId, timestamp])');
  });
});
