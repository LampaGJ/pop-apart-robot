# Pop-Apart Robot

A take-apart toy for kids on a multi-touch screen, in 3D. Pick an object from the shelf. Touch it and a part pops off. Drag the part, throw it, and paint with it. Press the wrench and the object builds itself again.

## Play it

**[Play Pop-Apart Robot in your browser](https://lampagj.github.io/pop-apart-robot/)**

## Run it yourself

Open `pop-apart-robot.html` in a modern browser. There is nothing to install and nothing to build, and it works with no network. The 3D view needs WebGL; without it the toy shows a flat view instead.

## How to play

- **🧩** opens the shelf. Touch a picture to choose an object.
- **Touch a part** to pop it off.
- **Drag a part** to move it through the air. It leaves paint in its own colour.
- **Let go** to throw it. Parts fall, bounce and roll.
- **Drag on empty space** to paint a rainbow line.
- **🔧** sends every loose part back home.
- **🧽** wipes the paint.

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
