---
niobium: 1
id: 20261226-1507-decisions-into-tasks-m2xq
title: What should happen right after you answer a decision card?
agent: antigravity
status: decided
built: yes
files:
  - core/src/project.rs
  - ui/src/screens/Home.tsx
  - ui/src/screens/Detail.tsx
  - skill/SKILL.md
choice: Agents treat every new decision as waiting work
decided_by: human
decided: 2026-12-26
---
## Why it matters
When you pick a new feature or direction on a decision card, today it is only saved in Memory. Nothing puts it onto the Plan for the next agent unless you type a task by hand.

## Options
### Offer a "Turn into a task" button right after deciding
Good: one click puts the chosen direction onto your Plan, while pure rules or "keep as is" answers stay out of the Plan.
Bad: one small follow-up button appears after you click Decide.
### Agents treat every new decision as waiting work
Good: zero extra clicks — just tell the next agent "continue" and it plans and builds what you picked.
Bad: an agent might start building something you only wanted to record for later.
### Just save the decision in Memory
Good: keeps the Plan completely under your manual control.
Bad: easy to answer ten cards and wonder why agents haven't started them yet.

## Recommendation
Offer a "Turn into a task" button right after deciding, so you pick which answers turn into immediate work.

## In plain words
This decides whether your answers on decision cards automatically become tasks for agents, or only when you click one button to add them to the Plan.
