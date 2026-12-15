# F-Droid and the free-software Android build

Status: current (2026-12-15). This doc is exported to the public snapshot.

The Android project has two product flavors. The **play** flavor is the store shell that loads
`www.datalyst.one` (package `com.datalyst.app`). The **fdroid** flavor is the free-software build
for F-Droid and similar stores (package `one.datalyst.app`): no Google Play services, no hardcoded
server, and a setup screen that asks for the user's own Datalyst server.

## What the fdroid flavor is

- **Self-hosted client, not a wrapper for one site.** On first launch `www/index.html` asks for a
  server address (`https://your-server.example.com`, or `http://192.168.1.20:3000` on a LAN).
  Nothing about the server is hardcoded, so F-Droid's "Tethered Network Services" anti-feature does
  not apply. F-Droid's "Non-Free Dependencies" and "Tracking" anti-features do not apply either:
  the APK contains no Play/Google/Firebase code and no analytics SDK, and the self-hosted server it
  talks to is built with analytics off.
- **Distinct application id `one.datalyst.app`.** It can be installed next to the Play app and
  stems from `datalyst.one`. The Play flavor keeps `com.datalyst.app`.
- **Changing the server later.** The web app's Settings screen shows a Server card ("Change
  server") only when the native `ServerConfig` plugin exists. It clears the saved origin and
  restarts at the setup screen. The card is in `src/components/settings/ServerConfigCard.tsx`.
- **Unreachable server is not a trap.** The fdroid Capacitor config sets `errorPath: "index.html"`,
  so a saved server that does not answer falls back to the same setup page with the address
  prefilled.
- **http on a LAN.** The fdroid manifest overlay sets `android:usesCleartextTraffic="true"`
  (`android/app/src/fdroid/AndroidManifest.xml`) because `docker compose up -d` serves plain
  `http://host:3000` on a local network. The setup copy recommends https for public servers. The
  play flavor keeps cleartext off.

### How it is wired

| Piece | File |
| --- | --- |
| Flavor switch and application id | `android/app/build.gradle` (`productFlavors { play; fdroid }`) |
| `dynamic_server` boolean (false in `main`, true in `fdroid`) | `android/app/src/main/res/values/bools.xml`, `android/app/src/fdroid/res/values/bools.xml` |
| Start URL selection, `ServerConfig` registration, error fallback | `android/app/src/main/java/com/datalyst/app/MainActivity.java` |
| Save/get/clear the server origin (origin only: scheme, host, optional port) | `android/app/src/main/java/com/datalyst/app/ServerConfigPlugin.java` |
| First-run setup page (English and pt-BR) | `www/index.html` → `android/app/src/main/assets/public/index.html` |
| Settings card in the web app | `src/components/settings/ServerConfigCard.tsx` |
| Plugin allowlist for Android | `capacitor.config.ts` → `android.includePlugins` |

`MainActivity.load()` reads the saved origin and builds the Capacitor `CapConfig` itself in the
fdroid flavor: saved origin as `server.url`, its host as the only `allowNavigation` entry, else no
`server.url` so the bundled setup page loads. The play flavor still uses
`android/app/src/main/assets/capacitor.config.json` unchanged.

`ServerConfigPlugin` only stores a URL in app-private SharedPreferences. It accepts only
`http(s)://host[:port]` (no userinfo, path, query or fragment) and rejects anything else.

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
- Emulator run (Android 15, x86_64, `google_apis`, debug-signed release APK, against a local
  self-hosted `next dev` plus Postgres 17):
  - first launch shows the bundled setup screen in English ("Connect your server");
  - entering `http://10.0.2.2:3460` and pressing Connect saves the origin, restarts, loads the
    self-hosted dashboard at that address (server log: `GET /dashboard 200`, local user created in
    Postgres) — the Capacitor bridge is live on the configured origin (widget sync calls the
    native `DatalystWidget` plugin);
  - Settings shows the **Server** card ("connected … at http://10.0.2.2:3460"); **Change server**
    clears it and returns to the setup screen;
  - entering an unreachable `http://10.0.2.2:3999` falls back to the setup screen with the
    address prefilled.
- The earlier `google-services.json` hook is gone; the Play flavor is unchanged in behavior
  (loads `www.datalyst.one`, package `com.datalyst.app`; its `bundlePlayRelease` output path is
  now `bundle/playRelease/app-play-release.aab`).
