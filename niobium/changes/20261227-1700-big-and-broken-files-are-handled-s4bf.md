---
niobium: 1
id: 20261227-1700-big-and-broken-files-are-handled-s4bf
title: Huge or broken files no longer reach the screen, and lost screenshots are reported
agent: claude-code
size: M
type: logic
status: needs-check
task: 20261227-1700-stage-4-big-and-broken-files-s4tk
proof:
  - niobium/proof/20261227-1700-big-and-broken-files-are-handled-s4bf
---
## What changed
A very long or half-merged summary file is replaced by a plain message. A proof file over 25 MB is not opened. Very wide screenshots are made smaller before they are saved. A screenshot that cannot be attached now shows a message.

## How to check
1. In a test project, put a merge marker block into niobium/STATE.md. Home shows a plain message.
2. Paste a very large screenshot on a change. It is added, and the file in niobium/proof is no wider than 1600 pixels.

## Why
A broken file showed as normal text, huge files could freeze the window, and a failed screenshot vanished silently.

## In plain words
The app says when a file is too big or broken, instead of showing nonsense or losing your picture.
