---
niobium: 1
id: 20261226-1509-simplify-navigation-tabs-r9tz
title: Should we keep all 6 main tabs, or trim the navigation?
agent: antigravity
status: decided
built: yes
files:
  - ui/src/App.tsx
  - ui/src/screens/Files.tsx
  - ui/src/screens/Share.tsx
choice: Keep all 6 tabs as they are
decided_by: human
decided: 2026-12-26
---
## Why it matters
The top bar currently has 6 tabs: Home, Plan, History, Memory, Files and Share. Keeping only what you actually use makes the app calmer and faster to move around.

## Options
### Keep all 6 tabs as they are
Good: every version 1 feature stays one click away and nothing is hidden.
Bad: the top bar can feel busy if you rarely open Files or Share.
### Tuck Files and Share into a calmer 4-tab bar
Good: Home, Plan, History and Memory stay front and centre, while Files, Passport and Build film remain available inside Memory or a menu.
Bad: takes one extra click to reach Passport or Build film.
### Remove Build film and focus purely on working with agents
Good: less code to maintain and a sharper focus on daily work with AI.
Bad: drops a shareable "wow" feature of version 1 (only with your OK).

## Recommendation
Keep all 6 tabs until you use the app on Windows 11 for a few days, or tuck Files and Share away if the bar feels crowded.

## In plain words
This decides whether the top bar stays full of all 6 sections, gets tidier with 4 main tabs, or drops the Build film video feature completely.
