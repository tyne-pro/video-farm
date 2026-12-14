#!/bin/bash
# Checks the freshly built Mac app: the system check downloads everything the generator needs, «Fix» repairs a
# broken render browser, then the self-test renders real clips. Results go to ./check
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
APP=$(find "$ROOT/src-tauri/target" -path '*bundle/*' -name 'TyneFarm.app' -maxdepth 6 | head -1)
MNT=""
if [ -z "$APP" ]; then
  # With only the dmg asked for, the bundler removes the .app: take it from the image
  DMG=$(find "$ROOT/src-tauri/target" -path '*bundle/dmg/*' -name '*.dmg' | head -1)
  MNT=$(mktemp -d)
  hdiutil attach "$DMG" -nobrowse -quiet -mountpoint "$MNT"
  APP="$MNT/TyneFarm.app"
fi
mkdir -p check
BIN="$APP/Contents/MacOS"
export FARM_DATA="$PWD/check-data" FFMPEG_PATH="$BIN/ffmpeg" FFPROBE_PATH="$BIN/ffprobe" FARM_WHISPER="$APP/Contents/Resources/whisper"
mkdir -p "$FARM_DATA"
GEN="$APP/Contents/Resources/generator"
"$BIN/node" "$GEN/scripts/prepare.mjs" medium | tee check/prepare.txt
# A damaged browser must be noticed and downloaded again
SHELL_BIN=$(find "$FARM_DATA/.engine" -type f -name chrome-headless-shell | head -1)
echo broken > "$SHELL_BIN"
"$BIN/node" "$GEN/scripts/prepare.mjs" medium --repair | tee check/repair.txt
"$BIN/node" "$GEN/scripts/selftest.mjs"
cp "$FARM_DATA/selftest.json" check/ 2>/dev/null || true
[ -z "$MNT" ] || hdiutil detach "$MNT" -quiet || true
echo 'Mac check passed'
