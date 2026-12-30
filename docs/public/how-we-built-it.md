# Pop-Apart Robot: how we built it

**TL;DR** (too long; didn't read): The maintainer asked an AI (artificial intelligence) assistant, Claude Code, to adapt another author's web game for children. The assistant found that the game's licence did not allow that. It changed nothing and asked what to do. The maintainer chose an original toy instead, then asked for a very quick first version. One assistant wrote it in one pass. The checks were light, and this page says which steps were skipped.

Last updated 2026-12-30

## The starting point

The maintainer had a folder with one file: a downloaded copy of another author's web game. The request was to make it more kid-friendly for a multi-touch screen (a screen that follows several fingers) with a fixed interface size.

## A stop before any change

The assistant read the file first. A notice in the first line said all rights were reserved. The game was not licensed for reuse, copying or redistribution. The assistant also checked which accounts this computer used for Git (a tool that records the history of files) and GitHub (a website that hosts that history). They did not match the game's author.

So the assistant changed nothing. It asked one question with three choices:

1. The game is yours, or you have permission.
2. Build an original toy instead.
3. Stop.

The maintainer chose the original.

## From question to first version

The assistant asked one question about the child's age and the screen. The maintainer asked instead for an MVP (minimum viable product: the smallest version that works) within two minutes.

The assistant made three decisions on the maintainer's behalf and stated each one:

- The theme is a robot that pops apart.
- The picture is 1920×1080 pixels (screen dots) and scales to fit the window.
- The app is one HTML (HyperText Markup Language, the language of web pages) file. It draws on a canvas (a blank drawing area in a web page). It has no dependencies (outside code it needs).

It then wrote the app in one pass. It also wrote a `CLAUDE.md` (a notes file that tells Claude Code about a project).

## What was checked

- A syntax check (a test that the code is readable to the computer) on the app's script passed.
- A headless browser (a web browser with no visible window) drew the page once. The screenshot showed the assembled robot and both buttons.

Touch on a real multi-touch screen was **not** checked. The sound was **not** checked. There are **zero** automated tests (programs that check other programs).

## Publishing it

The maintainer then asked for a public repository (a project folder with its history, shared online). The assistant made more decisions:

- The repository is named `pop-apart-robot`, after the new toy.
- The other author's file is listed in `.gitignore` (a list of files Git must leave out). It stays out of the repository.
- A README (the front page of a project) was added.

The maintainer's own tools did the publishing:

- A commit script took an explicit list of four files and saved them as a commit (one saved step in the history). It also scanned them for secrets such as passwords, using a tool called Gitleaks. The scan found none.
- A "WIP sentinel" (a work-in-progress flag) was switched on while the work ran.
- Two issues (entries in a to-do tracker) were opened: one to publish the first version, one to write these pages. The first is now closed.
- A git-guardian agent (an AI helper that looks after Git) ran the checks that come before a push (the upload). All of them passed. It handed the push back, and the main assistant ran it. The first version is now public.

## These pages

A writer agent running the Sonnet model (one of the AI models made by Anthropic, the company behind Claude Code) drafted these three pages. A reviewer agent running the Opus model (another of them) checked them for accuracy and plain language, and corrected them. The pages were prepared on a separate branch (a side line of the history), to land as their own commit.

## The numbers

| Item | Count |
| --- | --- |
| Commits for the first version | 1 |
| Files in that commit | 4 |
| Lines added in that commit | 181 |
| Lines in the app file | 128 |
| Tracker issues | 2 |
| Automated tests | 0 |
| Code reviews of the app during the build | 0 |

These counts describe the first version, before this set of pages.

## Honest trade-offs

The maintainer's general rules describe a longer process. This time the app had:

- no written spec (a description of what to build) and no plan,
- no subagent-driven development (handing separate tasks to separate AI helpers),
- no code review after each task,
- no rounds of fixes,
- no test suite.

One assistant wrote it in one pass, under a two-minute request. The longer process was skipped because the maintainer opted out of the design conversation.

The gain was speed. The cost is confidence. We know the page draws. We do not yet know how it feels, or whether it works well, under small hands on a real screen. Trying it there is the obvious next step.

## Read more

- [What it does](what-it-does.md)
- [The Claude Code setup](claude-code-setup.md)
