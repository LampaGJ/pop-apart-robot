#!/usr/bin/env bash
# Rebuilds vendor/: three.js and Rapier in one plain script (global PopApartVendor),
# so the page opens from file:// with no modules, build step or network.
# Usage: tools/vendor.sh   (needs node, npm and the network)
set -euo pipefail
three=0.188.0 rapier=0.21.0 esbuild=0.28.2
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/pop-apart-vendor.XXXXXX")"
trap 'command rm -rf "$tmp"' EXIT

cd "$tmp"
echo '{"private":true}' > package.json
npm install --ignore-scripts --no-audit --no-fund --save-exact \
  "three@$three" "@dimforge/rapier3d-compat@$rapier" "esbuild@$esbuild"
cat > entry.mjs <<'JS'
export * as THREE from 'three';
export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
export { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
export { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export { default as RAPIER } from '@dimforge/rapier3d-compat';
JS
mkdir -p "$repo/vendor"
node_modules/.bin/esbuild entry.mjs --bundle --minify --format=iife --global-name=PopApartVendor \
  --footer:js="if(typeof module==='object'&&module.exports)module.exports=PopApartVendor;" \
  --outfile="$repo/vendor/pop-apart-vendor.js"
command cp node_modules/three/LICENSE "$repo/vendor/LICENSE-three.txt"
command cp node_modules/@dimforge/rapier3d-compat/LICENSE "$repo/vendor/LICENSE-rapier.txt"
sha="$(shasum -a 256 "$repo/vendor/pop-apart-vendor.js" | cut -d' ' -f1)"
printf '{\n  "three": "%s",\n  "rapier": "%s",\n  "esbuild": "%s",\n  "sha256": "%s"\n}\n' \
  "$three" "$rapier" "$esbuild" "$sha" > "$repo/vendor/VERSIONS.json"
