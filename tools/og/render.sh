#!/bin/sh
# Renders the OG thumbnails (1200×630 JPG) into public/og/ with headless Chrome + sips.
set -e
cd "$(dirname "$0")/../.."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT=public/og
mkdir -p "$OUT"
for v in game wiki; do
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --window-size=1200,630 --virtual-time-budget=4000 \
    --screenshot="/tmp/kernel-og-$v.png" "file://$PWD/tools/og/og.html?v=$v" >/dev/null 2>&1
  name=$([ "$v" = game ] && echo og-kernel || echo og-kernel-wiki)
  sips -s format jpeg -s formatOptions 88 "/tmp/kernel-og-$v.png" --out "$OUT/$name.jpg" >/dev/null
  echo "$OUT/$name.jpg"
done
