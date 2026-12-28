---
niobium: 1
id: 20261226-1514-model-planner-future-n8xs
title: What should we do with the Model planner?
agent: antigravity
status: decided
built: yes
files:
  - ui/src/lib/planner.ts
  - ui/src/screens/Settings.tsx
  - ui/src/screens/Roadmap.tsx
choice: Learn from your real "Works" verdicts
decided_by: human
decided: 2026-12-26
---
## Why it matters
The Model planner suggests which AI tool to use for each task based on rules you enter by hand in Settings. Meanwhile, Niobium already knows which agent earned "Works" or "Didn't work" on every past task in this project.

## Options
### Learn from your real "Works" verdicts
Good: suggestions get smarter automatically based on which agent actually succeeded on similar tasks in your project, starting from your own preferences.
Bad: needs a handful of checked tasks before the track record means much.
### Keep it manual as it is
Good: completely predictable and already finished.
Bad: never adapts unless you edit Settings by hand.
### Remove the Model planner to simplify Settings
Good: cleaner Settings and Plan screens if you already know which agent you want to use.
Bad: drops a version 1 feature (only with your OK).

## Recommendation
Learn from your real "Works" verdicts, while keeping your manual order as the tie-breaker.

## In plain words
Right now you tell Niobium which AI tool is best for which task. We can keep it that way, let it learn from which agent actually did well for you, or remove the feature to keep Settings simpler.
