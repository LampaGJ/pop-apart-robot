# Pop-Apart Robot: the Claude Code setup

**TL;DR** (too long; didn't read): Claude Code is an AI (artificial intelligence) assistant that reads files, writes code and runs commands on a computer. The maintainer shapes how it works with written rules, automatic checks, specialist helpers and a to-do tracker. This project was small and quick, so it used only part of that setup.

Last updated 2026-12-30

## CLAUDE.md: the written rules

A `CLAUDE.md` is a plain text file of instructions that Claude Code reads. The maintainer has one for all projects. This project also has its own short one. It says what the toy is, how to run it, and that the other author's file must never be published.

Some key rules from the maintainer's general file, in plain words:

- **Keep work moving.** A rule or check must save time or prevent rework.
- **Decide small things.** Settle reversible details, say so in one line, and carry on.
- **Own the code.** Fix a fault, or record it and see it through.
- **Test behaviour.** Check what a user of the code would notice.
- **Be careful with Git** (a tool that records the history of files). Look before acting, and save only the files you mean to save.
- **Hand work to helpers.** Choose an AI model that suits the difficulty of the task.
- **Write plainly.** Use short sentences and explain terms.
- **Track requests.** Record each one as an issue (an entry in a to-do tracker), except for trivial ones.

Rules are intentions. This project did not follow all of them: for example, it has no tests. [How we built it](how-we-built-it.md) explains why.

## Hooks: automatic checks

A hook is a small program that Claude Code runs by itself at a set moment, such as just before a command. Here are some from the maintainer's setup, with the reason for each. The descriptions come from the notes at the top of each hook file. Our record does not say which of them acted during this project.

| Hook | Why it exists |
| --- | --- |
| `subagent-router` | It sends a helper task to a specialist when one clearly fits, and sets the AI model, because the assistant can forget to choose. |
| `poll-loop-guard` | It blocks certain waiting loops (commands that check again and again) that could keep running after the helper that started them is gone. |
| `enforce-progress` | It blocks long-running scripts (small programs) that do not report progress, so nobody waits blind. |
| `bash-guards` | It runs several command checks in one program, to save the cost of starting each one separately. |
| `worktree-install-guard` | It stops a slow install of outside code into an extra working copy of a project when the main copy already has the same code. |
| `git-guardian-autocommit` | When the assistant finishes a turn, it notes edited files not yet saved in Git; despite its name, it saves nothing itself. |

## Agents and skills used here

An agent is an AI helper with its own job. A skill is a reusable set of instructions for one kind of task.

- **The `/init` command:** a built-in command that creates a project's `CLAUDE.md`.
- **The brainstorming skill:** it helps design before building. It asked one question, and then the maintainer opted out.
- **The git-guardian agent:** it looks after Git work. Here it ran the checks before the push (the upload), and the main assistant then ran the push.
- **A writer agent:** it drafted these pages.
- **A reviewer agent:** it checked them for accuracy and plain language.

The app itself was written by one assistant, not split among helpers.

## The issue tracker and publishing tools

The work has two issues: publishing the first version, which is done, and writing these pages. A commit script (a small program that saves files into Git's history) took only a named list of files and scanned them for secrets such as passwords. A "WIP sentinel" (a work-in-progress flag) marked that work was under way.

## Read more

- [What it does](what-it-does.md)
- [How we built it](how-we-built-it.md)

## Could you do this too?

Yes, you can start much smaller. Open a folder with Claude Code and describe what you want in everyday words. Add a `CLAUDE.md` when you find yourself repeating instructions. Add checks only when a real problem calls for one. Check the licence before you build on someone else's work, and try the result yourself.

The official documentation is at https://code.claude.com/docs.
