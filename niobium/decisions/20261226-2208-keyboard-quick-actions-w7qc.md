---
niobium: 1
id: 20261226-2208-keyboard-quick-actions-w7qc
title: Should Plan and History support quick keyboard navigation?
agent: antigravity
status: decided
built: yes
files:
  - ui/src/screens/Roadmap.tsx
  - ui/src/screens/Timeline.tsx
choice: Add J/K, Enter and Delete shortcuts on Plan and History
decided_by: human
decided: 2026-12-26
---
## Why it matters
Home already supports `W` (Works), `D` (Doesn't work), `N` (Write a thought), and `T` (Go back in time). Adding Up/Down (`J`/`K`), `Enter` to open, and `Delete` on Plan and History would let power users fly through tasks without reaching for the mouse.

## Options
### Add J/K, Enter and Delete shortcuts on Plan and History
Good: fast keyboard flow across the whole app, completely invisible if you prefer the mouse.
Bad: a bit more focus state to maintain and test.
### Keep keyboard shortcuts only on Home and dialogs
Good: nothing extra to learn or accidentally press.
Bad: slower when organizing a long Plan.

## Recommendation
Add gentle arrow/J/K selection and Enter to open, while keeping Delete behind a confirmation or Take Back toast.

## In plain words
You would be able to move up and down your Plan and History with the keyboard and open items with Enter.
