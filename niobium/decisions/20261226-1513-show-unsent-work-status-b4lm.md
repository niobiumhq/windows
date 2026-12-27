---
niobium: 1
id: 20261226-1513-show-unsent-work-status-b4lm
title: Should Niobium show when notes or agent work haven't been sent to other computers yet?
agent: antigravity
status: decided
built: yes
files:
  - core/src/git.rs
  - core/src/project.rs
  - ui/src/screens/Home.tsx
choice: Show a plain-words status when work is only on this computer
decided_by: human
decided: 2026-12-26
---
## Why it matters
When you work across more than one computer or hand off between agents on branches, it is easy to wonder whether your latest notes are only on this machine or already on GitHub. Checking local Git state needs zero internet access.

## Options
### Show a plain-words status when work is only on this computer
Good: going by the last time Git fetched, a calm line like "2 notes not sent yet" or "Working on a side copy" lets you spot unsent work immediately, while keeping the app 100% offline.
Bad: adds one extra status line on Home when there is unsent work.
### Hide branch and sync status completely
Good: zero Git concepts ever appear in the interface.
Bad: hard to tell whether another computer or agent has seen your latest notes.

## Recommendation
Show a plain-words status only when there is unsent work or a side branch, and stay invisible when everything is in sync.

## In plain words
Without ever going online, Niobium can read your local Git history and tell you in plain words if some notes are still waiting on this computer.
