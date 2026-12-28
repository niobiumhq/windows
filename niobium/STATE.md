---
niobium: 1
project: Niobium
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-27
agent: claude-code
next: 20261227-1750-stage-9-tidy-the-repository-t9tk
---
## Where we are
All stages of the clean-up plan are built and wait for your check. The app now adds no commits for your clicks and only downloads the newest version.

All of it is in `main` (pull request 18), and the old pull requests are closed. Before and after pictures are in `niobium/proof/`. All tests pass on this computer. The installer, 150% scaling and Narrator were not tested. Still on v0.1.0; nothing has been published.

## What is next
Check the changes in the app and mark what works.

## Watch out
- Your clicks stay only on this computer until an agent commits them.
- The browser tests need `cargo build --release -p niobium-bridge` first. It also builds their practice project.
- `core` does everything with files and Git, `ui` is what people see, `app` is only the window around them.
- Undo and setup touch people's projects. Change `core/src/undo.rs` and `core/src/installer.rs` only together with a test.
- Commit messages with `[ci windows]` build the installer on GitHub. While the repository is private, that uses up your GitHub Actions minutes.
- At every switch between agents, follow the handover rule in `AGENTS.md`.
- Left from the plan: the folded tool list in Setup, a plain summary on the trust screen, and new pictures for the README.
