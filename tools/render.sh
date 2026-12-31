#!/usr/bin/env bash
# One headless Chrome render of the page.  Usage: tools/render.sh <query> <out.png>
# e.g. tools/render.sh 'object=robot' /tmp/robot.png ; add '&flat=1' for the flat view ; tools/render.sh 'shelf=1' /tmp/shelf.png
# add '&scatter=1' to see every part popped and lying on the ground
set -euo pipefail
query="${1:?usage: render.sh <query> <out.png>}"
out="${2:?usage: render.sh <query> <out.png>}"
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
# A throwaway profile per run, so several renders can run at the same time.
profile="$(mktemp -d)"; trap 'command rm -rf "$profile"' EXIT
"$chrome" --headless=new --user-data-dir="$profile" --hide-scrollbars --window-size=1920,1080 \
  --virtual-time-budget=1500 --screenshot="$out" "file://$repo/pop-apart-robot.html?$query"
