---
niobium: 1
id: 20261226-1508-screenshots-in-thoughts-j5wf
title: Should you be able to paste a screenshot into a thought or a "Doesn't work" report?
agent: antigravity
status: decided
built: yes
files:
  - core/src/project.rs
  - ui/src/parts/Answer.tsx
  - ui/src/parts/Overlays.tsx
  - ui/src/screens/Quick.tsx
choice: Allow pasting screenshots with Ctrl+V
decided_by: human
decided: 2026-12-26
---
## Why it matters
When something looks broken on screen, pasting a quick screenshot is much faster and clearer for an AI agent than trying to describe the layout bug in words.

## Options
### Allow pasting screenshots with Ctrl+V
Good: take a snip, press Ctrl+V in "Doesn't work" or Ctrl+Alt+N, and the next agent sees the exact problem.
Bad: saves extra image files inside `niobium/proof/` that grow the project folder slightly.
### Keep thoughts and bug reports text-only
Good: smallest possible project history and zero risk of accidentally pasting private screen content.
Bad: describing visual glitches in plain text takes longer and agents sometimes misunderstand.

## Recommendation
Allow pasting screenshots with Ctrl+V, with a clear preview and a one-click remove button before you send.

## In plain words
You would be able to paste a picture of a broken screen straight into a note for the next agent, just like in a chat app.
