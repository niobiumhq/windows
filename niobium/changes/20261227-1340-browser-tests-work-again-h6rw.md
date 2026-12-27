---
niobium: 1
id: 20261227-1340-browser-tests-work-again-h6rw
title: The automatic check works again, and Enter works on Plan and History
agent: claude-code
size: M
type: ui
status: needs-check
task: 20261227-1340-stage-0-make-the-check-work-b7qd
proof:
  - niobium/proof/20261227-1340-browser-tests-work-again-h6rw/browser-tests.txt
  - niobium/proof/20261227-1340-browser-tests-work-again-h6rw/blue-after.jpg
  - niobium/proof/20261227-1340-browser-tests-work-again-h6rw/red-after.jpg
---
## What changed
All browser tests failed because they used the sample project that was removed. They now build their own
practice project, in a part that is not shipped with the app. Fixing them showed two real bugs: on Plan and
History no button could be pressed with Enter, and in dark mode white text on blue and red buttons was too
faint. Both are fixed.

## How to check
1. Open Plan. Press Tab until a button has a blue ring, then press Enter. The button does its job.
2. Press j to move the highlight down a row, then Enter. That row opens.
3. In dark mode, look at a blue button. It is a little deeper than before and the text is easier to read.

## Why
Without a working check, no later change can be trusted.

## In plain words
The robot that tests every change was broken. It works again, and it found two things to fix.
