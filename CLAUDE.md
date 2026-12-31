# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

Pop-Apart Robot: an original kid-friendly take-apart toy for a multi-touch screen with a fixed interface size. A child picks an object from a shelf, pulls its parts off in a 3D scene, throws them, paints with them, and rebuilds it. Everything is plain scripts with no build step at run time and no network, so the page opens straight from a file.

The local working folder may also hold an `index.html`. That is a different thing: a downloaded copy of the third-party game "Cyber Rage" (© 2026 Sakpase G., all rights reserved, not licensed for reuse, copying or redistribution). It is listed in `.gitignore`. Never commit or push it, leave it untouched, and take no code, art or text from it. It is only the reference that prompted this project.

The repository is public on GitHub as `pop-apart-robot` and is served by GitHub Pages. The local folder keeps its older name, `cyber-rage`.

## Commands

- Run: `open pop-apart-robot.html`. URL options: `?object=<id>` opens one object, `?shelf=1` opens the shelf, `?flat=1` forces the flat 2D view, `?scatter=1` pops every part at load and `?bonk=<partIndex>:<count>,...` hits those parts that many times at load (both for render checks).
- Test (the gate): `node --test test/engine.test.js test/engine3d.test.js test/objects.test.js`
- One test: `node --test --test-name-pattern="objects/bus.js" test/objects.test.js`
- Render check: `tools/render.sh 'object=bus' /tmp/bus.png`, then look at the PNG (headless Chrome at its macOS path). `tools/render.sh 'shelf=1' /tmp/shelf.png` shows every shelf tile.
- Re-bundle the libraries: `tools/vendor.sh` (three.js and Rapier, versions pinned in the script; it writes `vendor/` and records the bundle's sha256 in `vendor/VERSIONS.json`). Run it only to change a library version.
- Deploy: every push to `main` runs `.github/workflows/pages.yml`. It runs the tests, then copies the page to `index.html`, plus `engine.js`, `damage.js`, `engine3d.js`, `objects/` and `vendor/`, into the site. A new top-level runtime file must be added to that copy step. Do not add a root `index.html` to the repository: that name is gitignored (see above), so the workflow creates it at deploy time.

## Architecture

Every file is a classic script, not an ES module, because module files do not load from `file://`. Each script attaches one global and also exports itself so Node tests can `require` it.

- **Object definitions (`objects/<id>.js`).** Each file calls `PopApart.define({id, name, group, parts})`. Parts are data: `box`, `ball`, `disc` or `poly`, with a home centre `x`,`y` in stage pixels (1920×1080, y points down, the ground line is y 1040), a depth `z` and thickness `d`, an optional turn `a`, a colour, and a material `m` (`plastic` by default, `metal`, `glass`, `rubber`, `wood`, `soft`). `validate` in `engine.js` is the contract: 8 to 60 parts, touchable sizes, home bounds, depth range, standing on the ground, a known material, and no part buried inside another unless it says `inside: true`. `PopApart.MATERIALS` is the one table for hit points, dent depth, chunk count, bounce and look. The page carries one `<script>` tag per object file, in shelf order, inside a marked block; `test/objects.test.js` fails when a file and its tag disagree.
- **`engine.js` (`PopApart`).** The registry and the contract, plus the flat 2D game: touch, physics and canvas drawing in stage pixels, with simple pop-off play and no damage. It draws the shelf tiles, and it is the fallback view when WebGL or Rapier is missing.
- **`engine3d.js` (`PopApart3D`).** The 3D game. `createView` turns a definition into three.js solids (100 stage pixels = 1 world unit, ground at y 0) under a fixed camera turned 20° and tilted 10°. `createGame` adds Rapier bodies. A part's body is enabled only while the part is loose, so attached, held and homing parts collide with nothing. A touch is a ray from the camera, a held part moves on a plane that faces the camera, and an unseen arena keeps loose parts in frame. Paint strokes come back as uv positions on two transparent sheets: a wall behind the object and the lawn. A release that never moved 30 px is a bonk and a longer drag pulls the part off whole. Bonks take a part from `whole` to `dented`, `cracked` (an attached part hangs loose and falls on the next bonk) and `broken` (chunks with their own bodies). `rebuild` mends everything. Every call returns `events` (`pop`, `bonk`, `dent`, `crack`, `fall`, `break`, `home`), and the page turns each event into a sound.
- **`damage.js` (`PopApartDamage`).** Geometry only: it gives solids enough vertices to dent, pushes dents in, draws crack lines and splits a solid into convex chunks. It holds no rules and no physics.
- **`pop-apart-robot.html`.** Page glue only: the fixed 1920×1080 stage scaled by a CSS transform, pointer events (one grab per `pointerId`, so every finger acts on its own), sounds, the paint canvases, the three icon-only buttons (🧩 shelf, 🧽 wipe, 🔧 rebuild) and the shelf overlay.
- **The engines read no globals.** Libraries, time (`nowMs`) and randomness are passed in. The tests therefore run the real engines, three.js and Rapier in Node, with a fixed clock and a fixed random.
- **`vendor/pop-apart-vendor.js`.** A generated bundle that exposes `THREE`, a few three.js addons and `RAPIER`. Never edit it by hand.

## Adding an object

Write `objects/<id>.js` against the contract (copy the shape of an existing object), add its `<script>` tag to the page, run its test, then render it and look at the picture. Objects are generic everyday things in the toy's own chunky style: no brands, no logos, no text, and nothing copied from a real product or another game. Keep every control icon-only and at least 160 px.
