---
niobium: 1
project: Niobium Context
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-27
agent: claude-code
next: 20261227-1600-stage-3-honest-cleanup-and-agent-files-d2vx
---
## Where we are
Stages 0 to 3 of the clean-up plan (`docs/audit/2026-12-26.md`) are finished and wait for the human's check. Stage 3 (branch `claude/stage3-work`) makes task cleanup honest and watches every agent instruction file. Automatic sync is still not fixed. Each stage is its own pull request on GitHub, stacked on the one before. Still on v0.1.0; nothing has been published.

## What is next
The human asked to stop after stage 3. Then: check the stages and merge the pull requests, newest first. The sync fix needs the card about syncing with GitHub.

## Watch out
- Automatic sync can leave code half-merged on a conflict. Turn it off in Settings until fixed.
- The browser tests need `cargo build --release -p niobium-bridge` first. It also builds their practice project.
- The work from `antigravity/plan-and-decisions` reaches `main` with the audit pull request.
- `core` does everything with files and Git, `ui` is what people see, `app` is only the window around them.
- Undo and setup touch people's projects. Change `core/src/undo.rs` and `core/src/installer.rs` only together with a test.
- Commit messages with `[ci windows]` build the installer on GitHub. While the repository is private, that uses up your GitHub Actions minutes.
- At every switch between agents, follow the handover rule in `AGENTS.md`.
