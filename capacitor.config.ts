import type { CapacitorConfig } from '@capacitor/cli';

// The native shells load the live site. www.datalyst.one is canonical (the apex
// 307s to it), so pointing here saves a redirect and keeps cookies on one host.
const config: CapacitorConfig = {
  appId: 'com.datalyst.app',
  appName: 'Datalyst',
  webDir: 'www',
  server: {
    url: 'https://www.datalyst.one/dashboard',
    // Capacitor keeps a page in the app only if its URL starts with server.url or its host is
    // listed here. Without this, the /login redirect (and every page outside /dashboard) opened
    // in Safari: App Review rejection 2.1(a) + 4 on 1.2.0 (39), 2026-11-18.
    allowNavigation: ['www.datalyst.one', 'datalyst.one'],
    cleartext: false,
    androidScheme: 'https'
  },
  android: {
    // Play store review and Apple sign-in are iOS-only. The in-app-review plugin depends on
    // Play Core (proprietary), which F-Droid forbids, so Android syncs without either plugin.
    // The Android store shell keeps its own server URL in MainActivity; see docs/FDROID.md.
    includePlugins: [
      '@capacitor/app',
      '@capacitor/browser',
      '@capacitor/local-notifications',
      '@capgo/capacitor-health',
    ],
  },
  plugins: {
    // MainActivity owns native insets, including older Android/WebView versions.
    SystemBars: {
      insetsHandling: 'disable',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_datalyst',
    },
  },
};

export default config;
