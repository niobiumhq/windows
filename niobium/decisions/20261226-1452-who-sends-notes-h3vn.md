---
niobium: 1
id: 20261226-1452-who-sends-notes-h3vn
title: Should the app itself send your notes to GitHub?
status: decided
built: dropped
files:
  - core/src/git.rs
choice: A Sync button in the app
decided_by: human
decided: 2026-12-26
---
## Why it matters
Your red lines say the app never uses the network. Sending notes from the app would cross that.

## Options
### Agents send and fetch
Good: the app stays offline.
Bad: a note leaves this computer only when an agent runs here, or you push it yourself.
### A Sync button in the app
Good: works without any agent.
Bad: you have to change a red line.

## Recommendation
Keep agents sending for now, and see whether you miss the button.

## In plain words
The app saves your notes on this computer. Something has to carry them to the others.
