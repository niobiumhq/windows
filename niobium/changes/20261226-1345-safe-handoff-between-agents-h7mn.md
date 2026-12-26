---
niobium: 1
id: 20261226-1345-safe-handoff-between-agents-h7mn
title: A safe handover from one agent to the next
agent: claude
size: S
type: setup
status: works
proof:
  - niobium/proof/20261226-1345-safe-handoff-between-agents-h7mn/tests.txt
checked: 2026-12-26T21:23
---
## What changed
The automatic checks no longer fail just because a test computer is slow. The rule for handing work between agents is written down, and there is a first task for the next agent.

## How to check
1. Open the project on GitHub. The last change on `main` has a green tick.
2. Open `AGENTS.md`. The handover rule is at the bottom.

## Why
One check ran out of time by half a second and stopped the merge.

## In plain words
The test that visits every screen now gets more time. The app itself is the same.
