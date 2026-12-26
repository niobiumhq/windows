---
niobium: 1
id: 20261226-1425-second-pair-of-eyes-k9mx
title: Fresh-eyes safety and bug pass on version 1
task: 20261226-1346-second-pair-of-eyes-r4kd
agent: antigravity
size: M
type: research
status: works
proof:
  - niobium/proof/20261226-1425-second-pair-of-eyes-k9mx/tests.txt
checked: 2026-12-26T21:24
---
## What changed
A full review of setup, undo, deleting notes, secret checking and the browser build turned up several subtle bugs, all now fixed with automatic tests:

- **Hiding a private key now hides the whole key.** Before, clicking "Hide it" or viewing a text proof only hid the top `BEGIN PRIVATE KEY` line and left the key itself visible.
- **Swapping one password or key for another is still caught.** Before, replacing an existing key in your rules with a new one slipped past the check because the total count stayed the same.
- **Setup checks your first task before touching any files**, ignores lines you removed in the preview, leaves binary pre-commit checks untouched, refuses links pointing outside the project when removing instructions, and no longer clears earlier "Worth a look" warnings when you click "Repair or update" in Settings.
- **Undo clears the task's confirmation too**, handles proof files with brackets in their names, and stops cleanly with a clear message if you try to save work while files outside a subfolder project have unsaved edits.
- **Deleting a project's notes cleans up pending "Take back" links**, refuses to follow a linked `niobium` folder, and lets you know if edited agent instructions were kept.
- **Tasks an agent marks as done on its own now show "Claimed, not confirmed by you"** on Plan, with an unchecked circle until you confirm them.
- **Small browser-build fixes:** a brand-new project with only planned tasks now shows "Planned" on the bottom line instead of "Just nowToday", a stale preview in Settings now reloads instead of closing, switching between two copies of a project won't reuse old screenshots, and clicking "Take back" after "Works" on Home confirms it was taken back.

## How to check
1. Open the sample project and go to Plan. Edit one planned task file by hand to say `status: done`. It appears with an empty circle and "Claimed, not confirmed by you" until you click the circle yourself.
2. Start setting up a fresh folder and add one first task. On Home, look at the line at the bottom: it reads "Planned", not "Just nowToday".
3. In Settings, click "Remove", edit `AGENTS.md` on disk, then click "Remove from…". The app warns that the file changed and keeps the preview open with the updated files instead of closing it.

## Why
These parts touch people's own files, Git history and passwords. Catching edge cases before the first Windows test makes the app safer without changing the new look you haven't judged yet.

## In plain words
A second AI agent read through the whole app and tried both the sample project and a brand-new folder, looking for places where files, undo or password hiding could slip up. Every bug it found is fixed and guarded by a new automatic test.
