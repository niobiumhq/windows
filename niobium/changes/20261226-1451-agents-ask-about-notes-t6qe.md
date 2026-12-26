---
niobium: 1
id: 20261226-1451-agents-ask-about-notes-t6qe
title: Agents ask about your notes and carry them between computers
task: 20261226-1450-notes-and-computers-m4wd
agent: claude
size: S
type: logic
status: works
proof:
  - niobium/proof/20261226-1451-agents-ask-about-notes-t6qe/tests.txt
checked: 2026-12-26T21:24
---
## What changed
On "continue", an agent does your failed checks and new notes first. If you ask for something else, it asks whether to do them too. Agents now fetch before work and send after it.

## How to check
1. Add a note in the app, then ask an agent on the same folder for something unrelated. It mentions your note and asks.
2. After it finishes, open the project on GitHub. Your note is there.

## Why
Notes could be read and then left alone, and stayed on one computer.

## In plain words
The app still never goes online. Your agent does the carrying.
