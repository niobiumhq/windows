---
niobium: 1
id: 20261226-2230-auto-sync-cleanup-and-fixes-p7mx
title: Auto-sync with Git, fix header tab jump, remove Check in button, and sync multi-task verdicts
agent: antigravity
size: M
type: ui
status: needs-check
proof:
  - niobium/proof/20261226-2230-auto-sync-cleanup-and-fixes-p7mx/tests.txt
---
## What changed
- **Auto-sync with Git**: Added automatic background Git sync (on by default, with a toggle in Settings) that pulls and pushes your notes automatically when opening a project or after you check/edit something, while keeping the manual Sync button on Home.
- **Fixed header navigation jumping** (from your thought in Memory): Locked header actions (`Decisions | Graveyard | Red lines | Thoughts` in Memory, plus History and Share) to the top of the header so changing subtitle length on the left never shifts the buttons.
- **Removed the Check in button**: Removed the `Check in` button and modal so Home stays clean and calm as before.
- **Fixed Plan tasks staying in "Needs check"**: Clicking **Works** on a change that covers multiple tasks (via `tasks:`) now marks all linked Plan tasks as `done` automatically, and `Needs check` tasks on Plan also show their checkbox circle so you can tick them done in one click.

## How to check
1. Open Memory and click between Decisions, Graveyard, Red lines, and Thoughts. The segmented buttons stay completely still.
2. Open Home. The Check in button is gone and Home stays clean.
3. Open Settings and check the new "Auto-sync with Git" switch (on by default).
4. Make a small change (like adding/deleting a thought) and wait 3 seconds; your notes sync with Git automatically.

## Why
You asked for automatic Git sync, noticed the segmented buttons jumping in Memory when subtitle text changed height, preferred Home without the Check in button, and noticed Plan tasks staying in "Needs check" after marking a multi-task change as Works.

## In plain words
Your notes now sync with Git automatically, the Memory tabs no longer jump around when you switch them, Home stays clean without the Check in button, and confirming a change marks all of its Plan tasks as done.
