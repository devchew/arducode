#!/bin/sh
# Replaces ardens/ with the web (wasm) player from a tiberiusbrown/Ardens
# release (default: the latest).
#   sh scripts/update-emulator.sh            latest release
#   sh scripts/update-emulator.sh v0.25.16   a given tag
set -e
REPO=tiberiusbrown/Ardens
TAG=${1:-$(curl -fsSL "https://api.github.com/repos/$REPO/releases/latest" | sed -n 's/.*"tag_name": *"\([^"]*\)".*/\1/p' | head -1)}
[ -n "$TAG" ] || { echo "could not find the latest release"; exit 1; }
HERE=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
echo "Downloading $REPO $TAG web player"
curl -fsSL -o "$TMP/web.zip" "https://github.com/$REPO/releases/download/$TAG/Ardens_web_wasm.zip"
curl -fsSL -o "$TMP/LICENSE" "https://raw.githubusercontent.com/$REPO/$TAG/LICENSE.txt"
unzip -q "$TMP/web.zip" -d "$TMP/web"
SRC=$(dirname "$(find "$TMP/web" -name ArdensPlayer.wasm | head -1)")
mkdir -p "$HERE/ardens"
cp "$SRC/ArdensPlayer.js" "$SRC/ArdensPlayer.wasm" "$TMP/LICENSE" "$HERE/ardens/"
echo "$TAG" > "$HERE/ardens/VERSION"
echo "ardens/ is now $TAG"
