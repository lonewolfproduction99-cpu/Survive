#!/usr/bin/env bash
# Export game/Survive.json to an HTML5 build with the official GDevelop CLI.
# Usage: tools/export.sh <path to the extracted GDevelop Linux zip> [output dir]
#   (GDevelop-5-<version>-linux.zip from https://github.com/4ian/GDevelop/releases)
set -euo pipefail
GD_APP="${1:?path to the extracted GDevelop app}"
OUT="${2:-docs}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
cp -r "$ROOT/game/." "$WORK/"
# No GDevelop session analytics in the build (Playgama 1.2.4: no external analytics). The engine only sends them
# when the project has a projectUuid, so the copy being exported has none; game/Survive.json keeps its own.
python3 -c "import json,sys; p=sys.argv[1]; d=json.load(open(p)); d['properties']['projectUuid']=''; json.dump(d,open(p,'w'))" "$WORK/Survive.json"
NODE_OPTIONS= timeout 600 xvfb-run -a "$GD_APP/gdevelop" --no-sandbox --disable-update-check --disable-gpu \
  --run-command EXPORT_HTML5_EXTERNAL "$WORK/Survive.json" 2>&1 | grep -iE "error|fail|export" | grep -viE "dbus|gpu|bus.cc" || true
test -f "$WORK/build/index.html" || { echo "Export failed: no index.html"; exit 1; }
rm -rf "$ROOT/$OUT"
mkdir -p "$ROOT/$OUT"
cp -r "$WORK/build/." "$ROOT/$OUT/"
touch "$ROOT/$OUT/.nojekyll"
python3 "$ROOT/tools/publish/bridge_config.py" "$ROOT/$OUT"
rm -rf "$WORK"
echo "Exported to $OUT ($(du -sh "$ROOT/$OUT" | cut -f1))"
