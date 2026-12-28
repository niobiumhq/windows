---
niobium: 1
id: 20261226-1712-shorter-setup-e5mt
title: Should setting up a project be one screen?
agent: claude
status: decided
built: yes
files:
  - ui/src/screens/Setup.tsx
choice: One screen with good defaults
decided_by: human
decided: 2026-12-26
---
## Why it matters
Setup asks several questions before you see anything. Someone trying the app for the first time may give up.

## Options
### One screen with good defaults
Good: name the project, see what gets added, done. The rest can be changed later.
Bad: red lines and the first task are easier to skip.
### Keep the steps
Good: each choice is explained.
Bad: slower start.

## Recommendation
One screen, with red lines offered right after on Home. Every added line stays visible before it is written.

## In plain words
Fewer questions before the app becomes useful.
