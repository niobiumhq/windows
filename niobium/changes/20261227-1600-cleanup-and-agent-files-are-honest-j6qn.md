---
niobium: 1
id: 20261227-1600-cleanup-and-agent-files-are-honest-j6qn
title: Only tasks you confirmed are cleaned up, and every agent file is watched
agent: claude-code
size: M
type: logic
status: needs-check
task: 20261227-1600-stage-3-honest-cleanup-and-agent-files-d2vx
proof:
  - niobium/proof/20261227-1600-cleanup-and-agent-files-are-honest-j6qn/tests.txt
---
## What changed
Cleanup now deletes only Done tasks that you confirmed, after the time set in Settings. A task stays if a
change for it still waits for your check. A task stays open until all its changes are checked, and "Doesn't
work" reopens every task of that change. Changes to Cursor, Copilot and Gemini instructions are now noticed
and shown. Removing Niobium takes their lines out too, and Repair keeps them up to date.

## How to check
1. In a test project, mark a task Done yourself and one only in its file. After the cleanup time, only yours is gone.
2. Set up a test project with Cursor, Copilot and Gemini. Add a line inside the Niobium part of one of them. Home asks you about it.
3. In Settings, choose Remove for the agent instructions. No Niobium file for those tools is left.

## Why
The app could delete a task nobody had checked, and could miss changes to what some agents are told.

## In plain words
The app throws away only what you have seen and accepted, and keeps an eye on every agent's instructions.

A project that already had Cursor or Gemini instructions may ask you about them once.
