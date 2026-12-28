---
niobium: 1
id: 20261227-1530-work-is-not-lost-or-leaked-t4hm
title: Your work is no longer lost or put into history by surprise
agent: claude-code
size: L
type: logic
status: needs-check
task: 20261227-1420-stage-2-never-lose-or-leak-work-k8tv
proof:
  - niobium/proof/20261227-1530-work-is-not-lost-or-leaked-t4hm/tests.txt
---
## What changed
Five problems are fixed. A thought written while Git shows an old point in history now stays. Fast clicks are
all kept. A new red line can no longer land inside a comment. Removing or restoring agent instructions no
longer puts your private, never-saved file into history. "Save my work" refuses files over 50 MB.

## How to check
1. Open a test project. Add a red line. It appears in the list and stays after you reopen the project.
2. Put a file larger than 50 MB in the project, then use "Save my work" (it appears when undo needs it). You see which file is too large and nothing is saved.
3. Click through several "That's fine" warnings quickly, then reopen. None of them comes back.

## Why
These could lose your work, or publish something you never chose to save.

## In plain words
When there is a risk, the app now keeps your file and leaves history alone, or tells you why it stopped.

While Git shows an old point in history (no branch), notes are kept in the folder but not in history, and
undo and "Save my work" wait until you are back on a branch. Automatic sync is not fixed: it waits for your
answer about going online.
