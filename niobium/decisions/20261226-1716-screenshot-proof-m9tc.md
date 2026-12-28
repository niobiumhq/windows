---
niobium: 1
id: 20261226-1716-screenshot-proof-m9tc
title: Must agents show a screenshot for every change you can see?
agent: claude
status: decided
built: yes
files:
  - skill/SKILL.md
choice: Leave it to the agent
decided_by: human
decided: 2026-12-26
---
## Why it matters
Proof can be a screenshot or only test output. A list of passing tests says little to someone who does not code.

## Options
### Screenshot required for visible changes
Good: you see the result before opening the app.
Bad: agents that cannot take pictures have to say why.
### Leave it to the agent
Good: no extra work for agents.
Bad: proof is often text you cannot judge.

## Recommendation
Require it, with "No proof, because ..." still allowed.

## In plain words
If it changes what you see, the agent shows you a picture.
