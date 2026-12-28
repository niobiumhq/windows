---
niobium: 1
id: 20261227-1740-quiet-history-safe-newest-q8sn
title: The app adds no commits for your clicks and only takes in the newest version safely
agent: claude-code
size: L
type: logic
status: needs-check
task: 20261227-1740-stage-8-quieter-history-q8tk
proof:
  - niobium/proof/20261227-1740-quiet-history-safe-newest-q8sn
---
## What changed
Clicks are saved in files only; the agent's next commit carries them. The app no longer sends anything. It gets the newest version on opening, on returning to the window and with Get newest, only when nothing has to be mixed, never asking for a password, and it says when it fails.

## How to check
1. Tick a task: no new commit appears.\n2. In a project that follows a server, press Get newest and read the line under the headline.

## Why
You chose it on two decision cards. The old sync could leave code half-merged and hid its errors.

## In plain words
Your history stays about your work, and getting updates cannot break your files.\n\nUntil an agent commits, your clicks exist only on this computer.
