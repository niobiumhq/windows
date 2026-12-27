---
niobium: 1
id: 20261227-0108-how-app-saves-history-c5mv
title: How often should your clicks in Niobium be saved to Git history?
status: decided
built: yes
agent: claude-code
files:
  - core/src/project.rs
  - core/src/git.rs
choice: Save notes with the next agent commit
decided_by: human
decided: 2026-12-27
---
## Why it matters
Every click that changes a note (a plan task, a thought, a choice, a red line) makes its own Git commit. Of the last 30 commits on this branch before the audit, almost all came from clicks, and they bury the commits about your code.

## Options
### One commit per click, as now
Good: nothing can be lost, and every click can be taken back.
Bad: history fills with "Plan: ..." lines.
### Group clicks into one commit
Good: one "Notes: 6 changes" commit when you leave the project or after a quiet minute.
Bad: for that minute a change is saved in the file but not yet in history.
### Save notes with the next agent commit
Good: no commits from the app at all.
Bad: notes stay unsaved in Git until an agent works, and may not reach your other computer.

## Recommendation
Group clicks. It keeps the safety and removes most of the noise.

## In plain words
Today every tick of a box gets its own diary page. You can have one page per sitting instead.
