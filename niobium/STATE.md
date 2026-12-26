---
niobium: 1
project: Niobium Context
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-26
agent: claude
next: 20261226-0201-try-on-windows-h2vk
---
## Where we are
Every feature of version 1 is built, and a second agent (Antigravity) has now gone through the code, the sample project and a fresh project looking for bugs. It fixed edge cases in private-key hiding, secret replacement checks, setup and uninstall safety, undo, deleting notes, claimed-done tasks and the fresh-project timeline, with 12 new Rust tests and new browser checks. All 75 core tests, 7 UI unit tests and 28 browser tests pass. The redesigned look, "Go back in time", earlier version 1 work, the bug-fix pass and the new Niobium app icons and vector logos wait for your check. Nothing has been published yet.

## What is next
In the evening, try the installer on a real Windows 11 computer and judge the new look, see-through background, Ctrl+Alt+N shortcut and film export. Anything marked "Doesn't work" comes before other work. The app is now called Niobium, which waits for your check. 17 open cards about the app wait in Decide. Start with the guided check-in and what happens after a decision. The first public release waits until you ask for it.

## Watch out
- `core` does everything with files and Git, `ui` is what people see, `app` is only the window around them.
- Undo and setup touch people's projects. Change `core/src/undo.rs` and `core/src/installer.rs` only together with a test.
- The look follows a few rules, written at the top of `ui/src/styles.css`. Colour always means something, and only the person's own screenshots are colourful.
- Commit messages with `[ci windows]` build the installer on GitHub. While the repository is private, that uses up your GitHub Actions minutes.
- At every switch between agents, follow the handover rule in `AGENTS.md`.
