---
niobium: 1
id: 20261226-1710-guided-check-in-a2kd
title: Add a guided check-in that ends with one message to your agent?
agent: claude
status: decided
built: yes
files:
  - ui/src/screens/Home.tsx
  - core/src/share.rs
choice: A check-in walk-through
decided_by: human
decided: 2026-12-26
---
## Why it matters
Eight changes wait for you. You answer them one by one, and nothing says when you are finished or what to tell the agent.

## Options
### A check-in walk-through
Good: one button goes through everything waiting, lets you add notes, and ends with a ready message to copy.
Bad: one more screen to build.
### Only a button after the last answer
Good: small to build: copy the message with your failures and notes.
Bad: no guided path through the app.
### Keep it as it is
Good: nothing new to learn.
Bad: you have to remember what to tell the agent.

## Recommendation
A check-in walk-through. It is the moment the app is for.

## In plain words
You check everything in one sitting and hand the result over with one click.
