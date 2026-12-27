---
niobium: 1
id: 20261226-1511-notify-when-agent-finishes-w6cb
title: Should Niobium alert you when an agent finishes work or asks a question?
agent: antigravity
status: decided
built: yes
files:
  - app/src/main.rs
  - ui/src/lib/store.ts
  - ui/src/screens/Settings.tsx
choice: Calm Windows notification when work waits for you
decided_by: human
decided: 2026-12-26
---
## Why it matters
Long AI tasks often run while you do something else. Right now Niobium updates quietly in the background, so you only notice new work when you remember to look.

## Options
### Calm Windows notification when work waits for you
Good: start an agent, switch to other work and get a single quiet nudge when there is something to check or decide.
Bad: works only while Niobium is running, and needs a mute setting.
### Live indicator inside the app only
Good: zero desktop pop-ups, just a gentle pulse in the window when an agent writes new files.
Bad: you still have to glance at the Niobium window yourself.
### Keep it completely quiet as it is now
Good: simplest and never interrupts your focus.
Bad: finished agent work can sit unnoticed for a long time.

## Recommendation
Add a live indicator inside the app first, and an opt-in Windows notification switch in Settings for long background tasks.

## In plain words
Niobium can gently let you know the moment an agent finishes a task, so you don't have to keep checking back.
