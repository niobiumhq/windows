---
niobium: 1
id: 20261226-1506-launch-agent-directly-k8vn
title: Should Niobium open your AI agent directly instead of only copying a prompt?
agent: antigravity
status: decided
built: yes
files:
  - app/src/main.rs
  - ui/src/screens/Home.tsx
  - ui/src/screens/Settings.tsx
choice: Open your chosen agent tool in one click
decided_by: human
decided: 2026-12-26
---
## Why it matters
Right now every task starts with copying a prompt, switching windows, opening your agent in the right folder and pasting it. That adds friction dozens of times a week.

## Options
### Open your chosen agent tool in one click
Good: one button copies the prompt and opens your tool in this project folder. The app itself stays offline.
Bad: you still paste the prompt yourself, and each tool needs its own way of being opened.
### Keep copy-to-clipboard only
Good: works with every web or desktop agent and needs zero setup.
Bad: extra window-switching and pasting on every single task.
### Run CLI agents inside a live panel in Niobium
Good: watch the agent work and check the result in one window.
Bad: makes the app much more complex and doesn't cover browser or IDE agents.

## Recommendation
Open your chosen agent tool in one click, while keeping the Copy button right beside it.

## In plain words
Instead of only copying instructions for you to paste, Niobium can also launch your coding tool straight into the project folder.
