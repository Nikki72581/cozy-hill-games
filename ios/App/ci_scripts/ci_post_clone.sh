#!/bin/sh
# Xcode Cloud runs this after it copies the repository and before it builds.
# The Xcode project needs two things that aren't saved in git: node_modules/
# (Capacitor and its plugins) and the games in ios/App/App/public.
set -e
cd "$(dirname "$0")/../../.."

# Node, straight from nodejs.org. (Homebrew sometimes compiles it from scratch,
# which can take longer than the whole build.)
NODE=v24.24.0
case "$(uname -m)" in arm64) ARCH=arm64 ;; *) ARCH=x64 ;; esac
FILE="node-$NODE-darwin-$ARCH.tar.gz"
TOOLS="$(mktemp -d)"
for f in "$FILE" SHASUMS256.txt; do
  curl -fsSL --retry 5 --retry-delay 5 -o "$TOOLS/$f" "https://nodejs.org/dist/$NODE/$f"
done
(cd "$TOOLS" && grep " $FILE\$" SHASUMS256.txt | shasum -a 256 -c -)
tar -xzf "$TOOLS/$FILE" -C "$TOOLS"
export PATH="$TOOLS/node-$NODE-darwin-$ARCH/bin:$PATH"
node --version

npm ci --no-audit --no-fund
npm run build:release   # the exact game versions recorded in games.json
npx cap sync ios
node scripts/ios-icon.mjs
