# F-Droid and the free-software Android build

Status: current (2026-12-15). This doc is exported to the public snapshot.

The Android project has two product flavors. The **play** flavor is the store shell that loads
`www.datalyst.one` (package `com.datalyst.app`). The **fdroid** flavor is the free-software build
for F-Droid and similar stores (package `one.datalyst.app`): no Google Play services, opens the
free Datalyst Cloud immediately after install, and can be pointed at the user's own self-hosted
server from Settings.

## What the fdroid flavor is

- **Install and use — no server setup first.** On first launch the app opens the free Datalyst
  Cloud app (`https://www.datalyst.one/dashboard`) exactly like the Play build: sign in and use
  it. Nothing asks for a server address.
- **Your own server is one option in Settings.** The Server card
  (`src/components/settings/ServerConfigCard.tsx`) appears only when the native `ServerConfig`
  plugin exists (the fdroid shell). It shows "Datalyst Cloud" with **Use my own server**, which
  opens the bundled setup page (`www/index.html`, English and pt-BR) to enter an address such as
  `https://your-server.example.com` or `http://192.168.1.20:3000` on a LAN. With a custom server
  saved, the card shows that address with **Change server** and **Use Datalyst Cloud**.
- **A setup screen never blocks a new install.** The setup page is shown only when the user asks
  for their own server, or as the error fallback (`errorPath: "index.html"`) when a saved custom
  server or Cloud cannot be reached. The page has both the address form and a secondary **Use
  Datalyst Cloud (free)** button, so a typo or an offline server is never a trap.
- **F-Droid anti-features.** *Tethered Network Services* does not apply: a simple Settings option
  points the app at any self-hostable Datalyst server. *Tracking* does not apply: the fdroid
  shell appends `DatalystFDroid` to its User-Agent, and the web analytics gate
  (`src/lib/posthog.ts`, `postHogAllowed` / `analyticsAllowed`) sends neither PostHog nor the
  Cloudflare beacon in that shell, even when it loads Datalyst Cloud; the self-hosted build sends
  nothing either, and the APK contains no analytics SDK. *Non-Free Dependencies* does not apply:
  no Play/Google/Firebase code.
- **Distinct application id `one.datalyst.app`.** It can be installed next to the Play app and
  stems from `datalyst.one`. The Play flavor keeps `com.datalyst.app`.
- **http on a LAN.** The fdroid manifest overlay sets `android:usesCleartextTraffic="true"`
  (`android/app/src/fdroid/AndroidManifest.xml`) because `docker compose up -d` serves plain
  `http://host:3000` on a local network. The setup copy recommends https for public servers. The
  play flavor keeps cleartext off.

### How it is wired

| Piece | File |
| --- | --- |
| Flavor switch and application id | `android/app/build.gradle` (`productFlavors { play; fdroid }`) |
| `dynamic_server` boolean (false in `main`, true in `fdroid`) | `android/app/src/main/res/values/bools.xml`, `android/app/src/fdroid/res/values/bools.xml` |
| Start URL selection (Cloud by default, saved custom server, or setup page), `ServerConfig` registration, `DatalystFDroid` User-Agent, error fallback | `android/app/src/main/java/com/datalyst/app/MainActivity.java` |
| `get` / `set` / `clear` / `openSetup`; saves one origin and a setup flag (origin only: scheme, host, optional port) | `android/app/src/main/java/com/datalyst/app/ServerConfigPlugin.java` |
| Bundled setup page (English and pt-BR) | `www/index.html` → `android/app/src/main/assets/public/index.html` |
| Settings card in the web app | `src/components/settings/ServerConfigCard.tsx` |
| Analytics off in the F-Droid shell | `MainActivity` (`FDROID_USER_AGENT`) + `src/lib/posthog.ts` (`fdroidShell` gate) |
| Plugin allowlist for Android | `capacitor.config.ts` → `android.includePlugins` |

`MainActivity.load()` builds the Capacitor `CapConfig` itself in the fdroid flavor:

| State | `server.url` | `allowNavigation` |
| --- | --- | --- |
| No saved custom server (default) | `https://www.datalyst.one/dashboard` | `www.datalyst.one`, `datalyst.one` |
| Custom server saved | saved origin (e.g. `http://192.168.1.20:3000`) | its host only |
| Setup page open (`openSetup()`) | none → bundled `www/index.html` | — |

`ServerConfigPlugin` stores only a URL and a setup flag in app-private SharedPreferences. It
accepts only `http(s)://host[:port]` (no userinfo, path, query or fragment) and rejects anything
else.

### No Google Play services

`capacitor.config.ts` sets `android.includePlugins` to `@capacitor/app`, `@capacitor/browser`,
`@capacitor/local-notifications` and `@capgo/capacitor-health`.

- `@capacitor-community/in-app-review` is excluded from Android: it pulls
  `com.google.android.play:review` (proprietary Play Core) and the app only calls it on iOS
  (`src/lib/reviewPrompt.ts`). It stays for iOS.
- `@capacitor-community/apple-sign-in` is iOS-only and excluded from Android too.
- `@capgo/capacitor-health` uses `androidx.health.connect:connect-client` (Apache-2.0, no Play
  Services dependency at build time).
- The unused `com.google.gms:google-services` Gradle plugin and its conditional `apply` block were
  removed from the Android build. There is no push-notification plugin in the app.

`npx cap sync android` regenerates `android/capacitor.settings.gradle`,
`android/app/capacitor.build.gradle`, `capacitor.plugins.json` and `capacitor.config.json`; those
generated files are committed and currently list only the four plugins above.

## Build it

Prerequisites: JDK 21, Android SDK platform 37 + build-tools 37, Node 22+ (validated with Node 26
and Java 21 on 2026-12-15).

```bash
npm ci --ignore-scripts --no-audit --no-fund
cd android
./gradlew --no-daemon assembleFdroidRelease -PdatalystUnsignedRelease=true
# -> android/app/build/outputs/apk/fdroid/release/app-fdroid-release-unsigned.apk
```

Or let the repo script do the sync and copy the artifact:

```bash
JAVA_HOME=/path/to/jdk-21 ANDROID_HOME=/path/to/android-sdk bash scripts/native-build.sh android-fdroid
# -> .native-artifacts/datalyst-fdroid-unsigned.apk
```

The release build is unsigned because no `android/key.properties` exists; F-Droid signs it with
its own key. The `play` flavor builds with `assemblePlayDebug` or `bundlePlayRelease`
(`scripts/native-build.sh android-debug` / `android-unsigned`), and the outputs moved to
`android/app/build/outputs/{apk,bundle}/play*/`.

No signing key is needed for the F-Droid build: it is unsigned and F-Droid signs it. The APK
contains Java/Kotlin code, the Capacitor runtime and the bundled web assets.

## F-Droid submission recipe

The recipe is ready in this repository:

- `fdroid/one.datalyst.app.yml` → copy to `metadata/one.datalyst.app.yml` in an
  [fdroiddata](https://gitlab.com/fdroid/fdroiddata) fork.
- `fdroid/metadata/one.datalyst.app/` (en-US and pt-BR description, summary, changelog, icon,
  feature graphic, phone screenshots) → copy to `metadata/one.datalyst.app/` with symlinks
  dereferenced:
  `cp -rL fdroid/metadata/one.datalyst.app <fdroiddata>/metadata/one.datalyst.app`
- Run `fdroid lint one.datalyst.app` and, if fdroidserver is available locally,
  `fdroid build one.datalyst.app:38`; then open the merge request with a note that the app is a
  self-hosted client whose server address is user-configurable (so no Tethered anti-feature), has
  no tracking and no non-free dependencies.

The recipe pins `commit: v1.2.0` and `gradle: [fdroid]` (fdroidserver runs
`assembleFdroidRelease`). The F-Droid buildserver has no Node/npm, so `sudo:` installs the pinned
Node 22.24.0 tarball into `/usr/local` (sha256 checked); its default JDK on Debian trixie is 21,
which AGP 9.4.1 needs. `prebuild` runs inside `subdir: android`, so it changes to the repo root
before `npm ci` (Gradle needs the Capacitor plugin sources from `node_modules`). `scanignore:
node_modules` keeps the scanner on the app's own files; the built APK is still scanned.

The recipe uses `AutoUpdateMode: Version`, `UpdateCheckMode: Tags` and:

```yaml
UpdateCheckData: 'android/app/build.gradle|versionCode\s+(\d+)||v?([\d.]+)'
```

so each public snapshot export that carries a new `version` in `native-version.json` must push a
matching `v<version>` tag (the export script does this automatically when publishing; an existing
tag is never moved). Bump `version`/`build` in `native-version.json` and `versionName`/`versionCode`
in `android/app/build.gradle` together before the export, otherwise F-Droid will not see a new
release.

`fastlane/metadata/android/` in the repo root is the Play listing copy and stays Play-focused; the
F-Droid listing text lives in `fdroid/metadata/one.datalyst.app/` and overrides it in fdroiddata.

## Verified on 2026-12-15

- `./gradlew --no-daemon assembleFdroidRelease -PdatalystUnsignedRelease=true` — BUILD SUCCESSFUL
  (Gradle 9.8.2, AGP 9.4.1, JDK 21, compileSdk/targetSdk 37, minSdk 26); `bundlePlayRelease`
  (`scripts/native-build.sh android-unsigned`) also succeeds after the flavor split.
- APK: `one.datalyst.app`, versionCode 38, versionName 1.2.0, 1.4 MB, one `classes.dex`; zero
  strings matching `com/google/android/play`, `com/google/android/gms` or `com/google/firebase` in
  the dex.
- Emulator run (Android 15, x86_64, debug build, against a local self-hosted `next dev` plus
  Postgres 17):
  - first launch goes straight to the free Datalyst Cloud login screen (`www.datalyst.one`), with
    no setup screen;
  - with a custom server saved (`http://10.0.2.2:3460`, written to the app's private prefs in the
    debug build), launch loads the self-hosted dashboard at that address (`GET /dashboard 200`,
    local user created in Postgres; Capacitor bridge live) and Settings shows the **Server** card
    with the URL, **Change server** and **Use Datalyst Cloud**;
  - **Change server** (`ServerConfigPlugin.openSetup()`) opens the bundled setup page ("Use your
    own server") prefilled with the saved address and a secondary **Use Datalyst Cloud (free)**;
  - **Use Datalyst Cloud** clears the saved address and restarts on the Cloud login screen;
  - an unreachable custom address (`http://10.0.2.2:3999`) falls back to the setup page with the
    address prefilled;
  - the Cloud-default state of the Server card ("Datalyst Cloud" + **Use my own server**) renders
    from the same component and plugin `get()`; it was not exercised on the emulator because it
    sits behind a Cloud sign-in.
- The earlier `google-services.json` hook is gone; the Play flavor is unchanged in behavior
  (loads `www.datalyst.one`, package `com.datalyst.app`; its `bundlePlayRelease` output path is
  now `bundle/playRelease/app-play-release.aab`).
