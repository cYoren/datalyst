#!/bin/bash
# Signed archive plus App Store Connect upload for Datalyst, from the Mac.
#
# Run this in a Terminal on the Mac, in a logged-in GUI session: the signing
# keychain is only unlocked there, so an SSH session fails with
# errSecInternalComponent. Xcode Cloud cannot be used for the upload either: its
# own store-upload step fails on Apple-side authentication for this app, and
# App Store Connect rejects the Cordova framework it signs.
#
# The app shell loads https://www.datalyst.one, so nothing has to be built for
# the web side. Only the native archive and the upload happen here.
set -euo pipefail

REPO="${DATALYST_REPO:-$HOME/builds/datalyst}"
TEAM_ID="2LPNFM9A89"
BUILD_NUMBER="$(date +%y%m%d%H%M)"
ARCHIVE="/tmp/datalyst-$BUILD_NUMBER.xcarchive"
EXPORT="/tmp/datalyst-$BUILD_NUMBER"

cd "$REPO"
echo "== repositório: $(pwd)"
if [ -n "$(git status --porcelain)" ]; then
  # A local build leaves generated files modified (capacitor.build.gradle,
  # Package.resolved). Stash them so the pull is clean; nothing is discarded.
  git stash push --quiet -m "pre-release $(date +%Y-%m-%dT%H:%M)" || true
  echo "== alterações locais guardadas em git stash"
fi
git fetch --quiet origin main
git checkout --quiet main
git pull --quiet --ff-only
echo "== commit: $(git rev-parse --short HEAD) $(git log -1 --pretty=%s)"

echo "== dependências"
npm ci --ignore-scripts --no-audit --no-fund

# Capacitor 8 ships a plugin whose Swift manifest still asks for 7.x, so the package
# graph cannot resolve before the repo patch runs. Xcode Cloud does this in
# ci_post_clone.sh; the local path has to do it too, or the archive fails with a
# dependency conflict instead of a signing error.
node scripts/fix-apple-sign-in-plugin.mjs

echo "== arquivando build $BUILD_NUMBER"
rm -rf "$ARCHIVE" "$EXPORT"
xcodebuild archive \
  -project ios/App.xcodeproj \
  -scheme App \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE" \
  CURRENT_PROJECT_VERSION="$BUILD_NUMBER" \
  -allowProvisioningUpdates

echo "== exportando e enviando para o App Store Connect"
cat > /tmp/datalyst-export.plist <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>signingStyle</key><string>automatic</string>
  <key>teamID</key><string>$TEAM_ID</string>
  <key>uploadSymbols</key><true/>
</dict>
</plist>
PLIST

xcodebuild -exportArchive \
  -archivePath "$ARCHIVE" \
  -exportOptionsPlist /tmp/datalyst-export.plist \
  -exportPath "$EXPORT" \
  -allowProvisioningUpdates

echo
echo "== pronto. build $BUILD_NUMBER enviado para o App Store Connect."
echo "   o processamento leva alguns minutos; depois é só anexar à versão 1.2.0 e reenviar para a revisão."
