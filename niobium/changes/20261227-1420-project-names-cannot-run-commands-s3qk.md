---
niobium: 1
id: 20261227-1420-project-names-cannot-run-commands-s3qk
title: A project can no longer run commands on your computer
agent: claude-code
size: M
type: logic
status: needs-check
task: 20261227-1420-stage-1-close-the-security-holes-w5ne
proof:
  - niobium/proof/20261227-1420-project-names-cannot-run-commands-s3qk/security.txt
---
## What changed
Three ways a downloaded or edited project could run something on your PC are closed: through its name in a
notification, through its folder name when opening an editor, and through a program file lying inside the
project (found while fixing the other two).

## How to check
1. In Settings, turn on notifications. Let an agent finish some work while Niobium is open. A notification still appears.
2. In Settings, pick "Terminal" under "Open agent in one click", then press the button on Home's next step. A terminal opens in the project folder.
3. If you use VS Code or Cursor, pick it instead and press the button. The project folder opens.

## Why
Niobium is meant for opening projects, also ones from other people.

## In plain words
The app used to read parts of a project as instructions for Windows. Now it treats them as plain text.
