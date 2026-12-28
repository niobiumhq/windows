---
id: 20261229-0053-e2e-failed-prompt-bar-e3t9
title: Update E2E loop test for the post-failure prompt bar
status: needs-check
created: 2026-12-29T00:53:43+01:00
agent: antigravity
proof:
  - niobium/proof/20261229-0053-e2e-failed-prompt-bar-e3t9/test.txt
files:
  - ui/e2e/loop.spec.ts
---

## What changed
- Updated `ui/e2e/loop.spec.ts` ("doesn't work: the reason reaches the graveyard and the task goes back on top") to assert that the new "Copy prompt for agent" button appears right after sending a change back, and to click "Done" before advancing to the next card.

## How to check
1. Run `npm --prefix ui run e2e` with `NIOBIUM_BROWSER=msedge` and confirm `e2e/loop.spec.ts` passes cleanly.
