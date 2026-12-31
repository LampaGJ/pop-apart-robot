# Pop-Apart Robot

A break-and-fix toy for kids on a multi-touch screen, in 3D. Pick an object from the shelf. Tap a part to dent it, crack it and break it into pieces. Drag a part to pull it off, throw it, and paint with it. Press the wrench and everything is mended and built again.

## Play it

**[Play Pop-Apart Robot in your browser](https://lampagj.github.io/pop-apart-robot/)**

## Run it yourself

Open `pop-apart-robot.html` in a modern browser. There is nothing to install and nothing to build, and it works with no network. The 3D view needs WebGL; without it the toy shows a flat view instead.

## How to play

- **🧩** opens the shelf. Touch a picture to choose an object.
- **Tap a part** to hit it. It dents, then cracks and hangs loose, then falls off, then breaks into pieces you can pick up.
- **Drag a part** to pull it off whole and move it through the air. It leaves paint in its own colour.
- **Let go** to throw it. Parts fall, bounce and roll.
- **Drag on empty space** to paint a rainbow line.
- **🔧** mends every part and sends it back home.
- **🧽** wipes the paint.

Parts are made of metal, glass, rubber, wood, plastic or something soft, and each takes hits in its own way: metal dents, glass shatters, rubber bounces and never breaks.

Every finger works on its own, so several kids can play at once. The screen has no text.

## Objects

Robot, car, bus, rocket, house, snowman and burger. More vehicles and everyday things are on the way.

## Status

This is an early version. The layout is fixed at 1920×1080 and scales to fit the window. The code and the art are original.

## Built with

- [three.js](https://threejs.org/) draws the 3D scene (MIT licence).
- [Rapier](https://rapier.rs/) moves the loose parts (Apache-2.0 licence).

Both are bundled in `vendor/`, next to their licence texts.

## Read more

- [What it does](docs/public/what-it-does.md): what a player can do, an example, and the limits.
- [How we built it](docs/public/how-we-built-it.md): the build story and its trade-offs.
- [The Claude Code setup](docs/public/claude-code-setup.md): the rules, checks and helpers behind it.
