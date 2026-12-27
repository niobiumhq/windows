---
niobium: 1
id: 20261226-2205-allow-git-sync-red-line-k4xp
title: Should we update the red line so Niobium can push and pull your Git notes?
agent: antigravity
status: decided
built: yes
files:
  - niobium/RULES.md
  - core/src/git.rs
  - ui/src/screens/Home.tsx
choice: Allow Git sync only (no tracking, no cloud)
decided_by: human
decided: 2026-12-26
---
## Why it matters
You chose "A Sync button in the app", which needs Niobium to talk to GitHub via Git. Right now `niobium/RULES.md` still says "Never add tracking or network access to the app", so agents must wait until you relax that red line for Git sync.

## Options
### Allow Git sync only (no tracking, no cloud)
Good: you get a one-click Sync button on Home to send and fetch notes between computers while keeping zero tracking and zero Niobium servers.
Bad: you need to update that line in Red lines (in Memory -> Red lines) so it allows Git sync.
### Keep the app 100% offline
Good: strict zero-network guarantee; agents push and pull for you whenever they run.
Bad: no Sync button inside the app.

## Recommendation
Update the red line in Memory -> Red lines to "Never add tracking or network access (except Git sync when I click Sync)", then agents can wire up the Sync button safely.

## In plain words
Agents aren't allowed to break your "no network" rule on their own. Once you adjust that red line, we can add the Sync button.
