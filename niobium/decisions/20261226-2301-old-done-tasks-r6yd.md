---
niobium: 1
id: 20261226-2301-old-done-tasks-r6yd
title: What should happen to old finished tasks?
agent: claude-code
status: decided
built: yes
choice: "Delete Done tasks; tasks that wait for a check or are not started stay"
decided_by: human
files:
  - core/src/project.rs
  - ui/src/screens/Settings.tsx
---
## Why it matters
You asked for done tasks to be cleaned up after a while. Today the app deletes their files by itself when you open a project, including some you never confirmed. You also asked agents never to delete entries.

## Options
### Hide them, keep the files
Good: the Plan stays short and nothing is ever lost. No surprise commits.
Bad: the niobium folder keeps growing (a task file is under 1 KB).
### Delete only ones I confirmed, after I press a button
Good: the folder stays small, and you see it happen.
Bad: the story of a finished task is gone from the folder (history still has it).

## Recommendation
Hide them. A short list is what you wanted, and hiding gives that with no risk.

## In plain words
Put finished tasks in a drawer, or throw them away.

## Why this one
The human's words, in chat: "Ma kasować zadania Done, te które wymagają sprawdzenia lub nie są zaczęte mają wisieć."
