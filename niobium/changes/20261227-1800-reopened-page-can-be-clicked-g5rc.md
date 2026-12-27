---
niobium: 1
id: 20261227-1800-reopened-page-can-be-clicked-g5rc
title: A page opened while the last one is closing is no longer invisible
agent: claude-code
size: S
type: logic
status: needs-check
task: 20261227-1800-a-reopened-page-can-be-used-g5tk
proof:
  - niobium/proof/20261227-1800-reopened-page-can-be-clicked-g5rc
---
## What changed
Each opening is now a new page. A page that is closing takes no keys and no clicks, and does not take the focus away. Two browser tests no longer depend on lucky timing.

## How to check
1. In History, open a change, press Esc and click it again at once.
2. The page appears and its buttons work.

## Why
Testing before the merge showed the reopened page stayed invisible and ate every click.

## In plain words
Closing and opening pages quickly no longer leaves the app looking stuck.
