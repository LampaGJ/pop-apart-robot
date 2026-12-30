# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

An original kid-friendly take-apart toy for a multi-touch screen with a fixed interface size. The app is `pop-apart-robot.html`: one self-contained file, plain canvas, no dependencies, no build step.

The local working folder may also hold an `index.html`. That is a different thing: a downloaded copy of the third-party game "Cyber Rage" (© 2026 Sakpase G., all rights reserved, not licensed for reuse, copying or redistribution). It is listed in `.gitignore`. Never commit or push it, leave it untouched, and take no code, art or text from it. It is only the reference that prompted this project.

The repository is public on GitHub as `pop-apart-robot`. The local folder keeps its older name, `cyber-rage`.

## Commands

- Run: `open pop-apart-robot.html` (any modern browser; `ctx.roundRect` needs Chrome 99+ or Safari 16+).
- Syntax check: `sed -n '/^<script>$/,/^<\/script>$/p' pop-apart-robot.html | sed '1d;$d' > /tmp/par.js && node --check /tmp/par.js`
- There is no build, lint or test suite.
- Deploy: every push to `main` runs `.github/workflows/pages.yml`, which copies `pop-apart-robot.html` to `index.html` in the site artifact and publishes it with GitHub Pages. Watch a run with `gh run watch`. Do not add a root `index.html` to the repository: that name is gitignored (see above), so the workflow creates it at deploy time.

## Architecture of `pop-apart-robot.html`

- **Fixed stage.** Everything is laid out in a 1920×1080 coordinate space (`W`, `H`, `FLOOR`). `fit()` scales and centres `#stage` with a CSS transform; `pos()` maps pointer events back into stage pixels. Change the target screen by changing `W`/`H` and the canvas/CSS sizes together, then re-place the parts.
- **Parts.** `parts` lists the robot's pieces back to front. Each has a home centre (`hx`, `hy`) and live state (`x`, `y`, `a`, velocities). Three flags drive behaviour: `at` (attached at home), `held` (under a finger), `back` (flying home after the rebuild button). `order()` gives draw and hit order: attached parts in list order, loose parts by most recent grab (`z`).
- **Multi-touch.** `grabs` maps `pointerId` to one grab, so every finger acts independently. A grab on a part pops it off (first touch) and drags it; a grab on empty space paints a rainbow line. `hit()` pads every part by 24 px for small fingers.
- **Paint layer.** An offscreen canvas (`paint`) collects a stroke for every drag, in the dragged part's colour. `draw()` composites it under the robot each frame. This is the "artistic" half of the toy.
- **Loop.** `frame()` calls `step(dt)` (gravity, wall/floor bounce, return-home easing, sparks) then `draw()`.
- **Controls.** Two text-free DOM buttons inside the stage: 🔧 sends loose parts home, 🧽 clears the paint layer. Keep new controls icon-only and at least 160 px.
