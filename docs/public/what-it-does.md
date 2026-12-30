# Pop-Apart Robot: what it does

**TL;DR** (too long; didn't read): Pop-Apart Robot is a take-apart toy for children on a multi-touch screen (a screen that follows several fingers at once). A touch pops a part off a cartoon robot. A finger can drag the part, throw it, and paint with it. One button rebuilds the robot. Another button wipes the paint. It is a first version, and it has not been checked on a real multi-touch screen.

Last updated 2026-12-30

## What a player can do

- **Pop off a part.** The robot has 21 parts, such as feet, hands, eyes and an antenna. The first touch pops a part loose with a burst of sparks. The code also plays a short "pop" sound, both then and when the part returns home.
- **Drag a part.** The part follows the finger. It paints a line in its own colour.
- **Throw a part.** Let go while the finger moves, and the part flies. Parts fall, spin, and bounce off the floor and the edges of the picture.
- **Set a part down.** After a drag, hold the finger still for a moment, then let go. The part drops without a throw.
- **Paint a rainbow.** Drag a finger across empty space. A line appears, and its colour keeps changing. A tap without a drag paints nothing.
- **Use several fingers.** The code follows each finger separately. This is meant to let several children play together.
- **Rebuild the robot.** The wrench button (🔧) sends every loose part back home. A part that a finger still holds stays with that finger.
- **Wipe the paint.** The sponge button (🧽) clears all the lines. It does not move any parts.

A faint outline shows where each missing part belongs. The screen has no words, only pictures.

## One example, start to finish

1. A grown-up opens the file `pop-apart-robot.html` in a modern web browser (the program that shows web pages). There is nothing to install.
2. The robot appears against a pale sky, with a strip of green ground below.
3. A child touches the robot's head. The head pops off.
4. The child drags the head across the screen. It leaves an orange line.
5. The child lets go mid-swipe. The head flies, falls and bounces.
6. A friend draws a rainbow line in the empty sky at the same time.
7. The child presses the wrench. The head glides home and settles into place with a pop.
8. The child presses the sponge. The paint disappears, and the toy is ready again.

## What it does not do

- It has no score, levels, timer or ending.
- It has no words, spoken instructions or menus.
- It does not save pictures or progress.
- It does not send anything over the internet. The code contains no network requests.
- It does not offer settings. The picture is laid out at 1920×1080 pixels (screen dots) and stretches or shrinks to fit the window, keeping its shape.
- It has no automated tests (programs that check other programs).
- It has **not** been checked with touch on a real multi-touch screen. The sound has not been checked either.

## Running it

The project notes say it needs Chrome 99 or later, or Safari 16 or later.

## Read more

- [How we built it](how-we-built-it.md)
- [The Claude Code setup](claude-code-setup.md)
