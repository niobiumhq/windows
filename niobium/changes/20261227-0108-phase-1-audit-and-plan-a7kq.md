---
niobium: 1
id: 20261227-0108-phase-1-audit-and-plan-a7kq
title: Audit of the whole app and a staged plan
agent: claude-code
size: L
type: research
status: needs-check
proof:
  - niobium/proof/20261227-0108-phase-1-audit-and-plan-a7kq/audit-tests.txt
---
## What changed
Read all the code, wrote hard tests, clicked through a separate build on Windows and wrote the findings and a
plan in `docs/audit/2026-12-26.md`, with screenshots. No product code was changed. Twelve new tests describe
bugs and are skipped until the bugs are fixed. Three questions wait as decision cards.

## How to check
1. Open `docs/audit/2026-12-26.md` and read "The short version".
2. Look at the pictures in `docs/audit/screens/`: do you recognise the problems?
3. Answer the three decision cards on Home.
4. Say yes, or what to change, in the list of stages.

## Why
You asked for an audit and a plan to approve before anything is changed.

## In plain words
This is the list of what is broken or confusing, and the order I suggest for fixing it.
