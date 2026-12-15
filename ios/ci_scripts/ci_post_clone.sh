#!/bin/sh
# Xcode Cloud runs this after cloning the repository and before resolving packages.
# The Capacitor Swift packages are referenced from node_modules by relative path, so
# a fresh clone cannot resolve them until dependencies are installed. Installing with
# --ignore-scripts skips Prisma generation, which needs a database URL that an iOS
# build does not have; the patch script below is then run explicitly.
set -e

cd "$CI_PRIMARY_REPOSITORY_PATH"

# Xcode Cloud images do not always ship Node, and the Homebrew fallback now fails on the
# macOS 27 images: the node formula has no bottle there, so brew builds it from source and
# dies with "configure: error: C compiler cannot create executables" after minutes of work.
# Capacitor 9 requires Node 24. The official prebuilt tarball needs no compiler and pins the version, so the build
# environment stops depending on which image Apple hands us.
PATH="/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin:/opt/homebrew/bin:$PATH"
export PATH

if ! command -v npm >/dev/null 2>&1; then
  NODE_BOOTSTRAP_VERSION=24.23.0
  case "$(uname -m)" in
    arm64) node_arch=darwin-arm64 ;;
    *)     node_arch=darwin-x64 ;;
  esac
  node_dir="$HOME/node-bootstrap"
  echo "npm not found, installing prebuilt Node $NODE_BOOTSTRAP_VERSION ($node_arch)"
  mkdir -p "$node_dir"
  curl -fsSL "https://nodejs.org/dist/v${NODE_BOOTSTRAP_VERSION}/node-v${NODE_BOOTSTRAP_VERSION}-${node_arch}.tar.gz" \
    | tar -xz -C "$node_dir" --strip-components=1
  PATH="$node_dir/bin:$PATH"
  export PATH
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "npm is still unavailable after the bootstrap, stopping instead of guessing"
  exit 1
fi

npm ci --ignore-scripts --no-audit --no-fund
node scripts/fix-apple-sign-in-plugin.mjs
# Xcode Cloud disables automatic package resolution, so the resolved file must match
# the patched manifests before validation runs.
xcodebuild -resolvePackageDependencies -project ios/App.xcodeproj -scheme App

echo "ci_post_clone: dependencies installed, plugin patched, packages resolved"
