#!/usr/bin/env bash
# Builds the test version into test-site/public. Usage: tools/build-test.sh "TEST #12"
# Uses the same file list as the live site (the "cp -r" line in pages.yml), then:
# - names the app with the label, so it can't be mistaken for the live one
# - empties config.js, so the test never touches live reminders or backups
# - asks search engines not to list it
set -euo pipefail
cd "$(dirname "$0")/.."
LABEL="${1:-TEST}"
[[ "$LABEL" =~ ^[A-Za-z0-9\ #]+$ ]] || { echo "Label: letters, digits, spaces and # only" >&2; exit 1; }
OUT=test-site/public
FILES=$(sed -n 's|^ *cp -r \(.*\) /tmp/site/$|\1|p' .github/workflows/pages.yml)
[ -n "$FILES" ] || { echo "File list not found in pages.yml" >&2; exit 1; }
rm -rf "$OUT"; mkdir -p "$OUT"
# shellcheck disable=SC2086
cp -r $FILES "$OUT/"
printf '/* Test version: no reminders or online backup. */\nwindow.CROISSANT_CONFIG={};\n' > "$OUT/config.js"
printf '/*\n  X-Robots-Tag: noindex\n' > "$OUT/_headers"
sed -i "s|\"name\": \"Coffee Lingo\"|\"name\": \"Coffee Lingo $LABEL\"|; s|\"short_name\": \"Coffee Lingo\"|\"short_name\": \"$LABEL\"|" "$OUT/manifest.webmanifest"
sed -i "s|name=\"apple-mobile-web-app-title\" content=\"Coffee Lingo\"|name=\"apple-mobile-web-app-title\" content=\"$LABEL\"|" "$OUT/index.html"
printf '<div style="position:fixed;z-index:9999;right:8px;top:calc(env(safe-area-inset-top) + 4px);padding:2px 8px;border-radius:99px;background:#5B2BD9;color:#fff;font:700 11px/1.5 system-ui;pointer-events:none">%s</div>\n' "$LABEL" >> "$OUT/index.html"
grep -q "\"short_name\": \"$LABEL\"" "$OUT/manifest.webmanifest" && grep -q "app-title\" content=\"$LABEL\"" "$OUT/index.html" || { echo "Could not label the test version" >&2; exit 1; }
echo "Built $OUT ($LABEL)"
