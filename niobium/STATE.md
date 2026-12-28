---
niobium: 1
project: Niobium
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-27
agent: claude-code
next: 20261227-1750-stage-9-tidy-the-repository-t9tk
---
## Where we are
The app now speaks English, Polish, German and Spanish, following the language of Windows. This is on the branch `claude/languages`, in a pull request that is not merged yet. The new look and the clean-up stages are in `main`. All of it waits for your check.

All tests pass on this computer. Both changes were tested in a browser, not in the desktop window. The installer, 150% scaling and Narrator were not tested. No native speaker has checked the German and Spanish. Still on v0.1.0; nothing has been published.

## What is next
Another agent reviews and merges the pull request. Then try the app in your language and mark what works.

## Watch out
- New text in the app needs Polish, German and Spanish in `ui/src/lib/lang/`. `npm test` fails when one is missing. Text for agents stays English.
- Your clicks stay only on this computer until an agent commits them.
- The browser tests need `cargo build --release -p niobium-bridge` first. It also builds their practice project.
- The look follows `DESIGN.md`. `npm test` in `ui` fails when a colour or size is typed outside `ui/src/styles/tokens.css`.
- `core` does everything with files and Git, `ui` is what people see, `app` is only the window around them.
- Undo and setup touch people's projects. Change `core/src/undo.rs` and `core/src/installer.rs` only together with a test.
- Commit messages with `[ci windows]` build the installer on GitHub. While the repository is private, that uses up your GitHub Actions minutes.
- At every switch between agents, follow the handover rule in `AGENTS.md`.
- Left from the plan: the folded tool list in Setup and a plain summary on the trust screen.
