---
niobium: 1
id: 20261226-1510-all-projects-hub-v3dn
title: Should the welcome screen show what is waiting across all your projects?
agent: antigravity
status: decided
built: yes
files:
  - core/src/api.rs
  - ui/src/screens/Setup.tsx
  - ui/src/App.tsx
choice: Keep the simple project list
decided_by: human
decided: 2026-12-26
---
## Why it matters
When you run AI agents on several projects at once, today you have to open each project one by one just to see whether something is ready to check or decide.

## Options
### Show waiting counts on every project card
Good: one glance at the welcome screen shows which projects have changes to check, open decisions or unread thoughts.
Bad: opening the welcome screen reads a few folders on disk at once, and projects you have not trusted must show nothing.
### Keep the simple project list
Good: fastest startup and the quietest welcome screen.
Bad: you have to switch into each project to find out where an agent finished.

## Recommendation
Show waiting counts on every project card, so Niobium works as one calm hub for all your projects.

## In plain words
Instead of just listing your project names, the welcome screen would show a small badge like "2 to check, 1 decision" on each project.
