---
niobium: 1
id: 20261227-1750-repository-is-tidier-t9dy
title: Smaller files, no unused pictures in the app, and documents that are true
agent: claude-code
size: M
type: text
status: needs-check
task: 20261227-1750-stage-9-tidy-the-repository-t9tk
proof:
  - niobium/proof/20261227-1750-repository-is-tidier-t9dy
---
## What changed
The styles are in one file per part of the app, and project.rs is split into verdicts, plan, proof and cleanup. Brand pictures moved to docs/brand and no longer ship in the app. The old sample clean-up at start is gone. README, CONTRIBUTING, CHANGELOG, PLAN and the installer name match the app.

## How to check
Open the app. It looks and works the same as after stage 8.

## Why
Two files were very long, and some documents said things that were no longer true.

## In plain words
The project is easier to work in, and its documents tell the truth.
