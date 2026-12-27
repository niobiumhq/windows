---
niobium: 1
id: 20261226-1715-new-versions-k3rb
title: How should people learn about a new version?
agent: claude
status: decided
built: yes
files:
  - ui/src/screens/Settings.tsx
choice: A button that opens the releases page
decided_by: human
decided: 2026-12-26
---
## Why it matters
The app never goes online, so it cannot tell anyone that a fix is out.

## Options
### A button that opens the releases page
Good: the app stays offline; your browser does the visit.
Bad: people have to remember to look.
### Automatic updates
Good: everyone gets fixes.
Bad: needs you to change the red line about network access.
### Nothing in the app
Good: nothing to build.
Bad: many will stay on an old version.

## Recommendation
The button in Settings.

## In plain words
One click shows whether there is something newer.
