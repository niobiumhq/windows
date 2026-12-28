---
niobium: 1
project: Niobium Context
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-26
agent: antigravity
next: 20261226-2230-auto-sync-cleanup-and-fixes-p7mx
---
## Where we are
Added automatic Git sync (on by default, toggle in Settings), fixed the header navigation jump in Memory/Share/History when subtitle length changes, removed the Check in button to keep Home clean, and updated verdict handling so multi-task changes mark all linked Plan tasks as done (and `Needs check` tasks on Plan can also be ticked done directly). All Rust and UI tests pass and the updated Windows installer is built in Downloads. Still on v0.1.0; nothing has been published.

## What is next
Try the updated installer in Downloads and verify Memory tab stability, clean Home without Check in, and automatic Git sync.

## Watch out
- `core` does everything with files and Git, `ui` is what people see, `app` is only the window around them.
- Undo and setup touch people's projects. Change `core/src/undo.rs` and `core/src/installer.rs` only together with a test.
- Commit messages with `[ci windows]` build the installer on GitHub. While the repository is private, that uses up your GitHub Actions minutes.
- At every switch between agents, follow the handover rule in `AGENTS.md`.
