---
niobium: 1
id: 20261226-2206-system-tray-background-mode-m9vd
title: Should closing Niobium keep it running quietly in the Windows tray?
agent: antigravity
status: decided
built: yes
files:
  - app/src/main.rs
  - ui/src/screens/Settings.tsx
choice: Minimize to Windows system tray on close (with an opt-out in Settings)
decided_by: human
decided: 2026-12-26
---
## Why it matters
Both Ctrl+Alt+N quick thoughts and calm Windows notifications only work while Niobium is running. If closing the window quits the app completely, you can miss notifications after an agent finishes.

## Options
### Minimize to Windows system tray on close (with an opt-out in Settings)
Good: Ctrl+Alt+N and agent-finished notifications always stay alive in the background without cluttering the taskbar.
Bad: takes a tiny amount of memory in the background until you quit from the tray icon.
### Always quit when closing the window
Good: simple and predictable; nothing stays running after you click X.
Bad: notifications and Ctrl+Alt+N stop as soon as you close the window.

## Recommendation
Minimize to the tray with a clear toggle in Settings and a "Quit Niobium" item on the tray icon.

## In plain words
Closing the window would tuck Niobium into the small icons near your clock so it can still nudge you when an agent finishes.
