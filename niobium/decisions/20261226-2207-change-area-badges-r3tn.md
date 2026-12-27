---
niobium: 1
id: 20261226-2207-change-area-badges-r3tn
title: Should each change show plain-words badges for which areas it touched?
agent: antigravity
status: decided
built: yes
files:
  - core/src/project.rs
  - ui/src/screens/Home.tsx
  - ui/src/screens/Detail.tsx
choice: Show calm area badges on Change cards
decided_by: human
decided: 2026-12-26
---
## Why it matters
When checking an agent's work, knowing whether it touched "Look & layout", "Core logic", "Settings" or "Tests" gives instant confidence without having to read raw code diffs.

## Options
### Show calm area badges on Change cards
Good: at a glance you see which parts of the project moved, and spot surprises early.
Bad: adds one extra small row of labels on Change pages.
### Keep Change cards text-only as they are
Good: cleanest and quietest layout.
Bad: you have to open Files to see which areas a change touched.

## Recommendation
Show up to 3 quiet area badges on the Change detail page only, keeping Home uncluttered.

## In plain words
Each finished change would show small plain-words labels like "Screens" or "Setup" so you know what it touched.
