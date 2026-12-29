---
id: 20261229-0038-background-watcher-and-updates-w4p8
title: Native background watcher, tray language, and read-only update detection
status: needs-check
created: 2026-12-29T00:38:17+01:00
agent: antigravity
proof:
  - niobium/proof/20261229-0038-background-watcher-and-updates-w4p8/test.txt
files:
  - core/src/git.rs
  - core/src/api.rs
  - core/tests/robust.rs
  - app/Cargo.toml
  - app/src/main.rs
  - ui/src/lib/types.ts
  - ui/src/lib/store.ts
  - ui/src/App.tsx
  - ui/src/screens/Home.tsx
  - ui/src/screens/Settings.tsx
  - ui/src/lib/lang/app.ts
  - ui/src/lib/lang/screens.ts
---

## What changed
- Added a native Rust file watcher (`notify-debouncer-mini`) in the desktop shell (`app/src/main.rs`) that watches `niobium/` and `.git/` for the open project, emits `niobium:changed` to refresh the UI immediately, and sends Windows notifications directly from Rust even when the window is hidden in the system tray.
- Loaded the saved language from `settings.json` during app startup so the system tray menu starts in the user's language instead of flashing English.
- Added `behind` commit count to `GitStatus` (`core/src/git.rs`) and a read-only `check_updates` command (`core/src/api.rs`) that runs `git fetch --quiet` without merging.
- Removed the `autoSync` toggle and automatic merging. On project open and window focus (throttled to 5 minutes), Niobium silently checks for remote updates (`check_updates`) and shows a clear notice with an accent "Get newest" button on Home when `behind > 0`, plus a manual "Check for updates" button when up to date.

## How to check
1. Open Settings and confirm the automatic sync switch is gone and the section shows "Tidying" with "Clean up done tasks".
2. Minimize Niobium to the system tray with Notifications turned on, then let an agent add a `needs-check` entry; confirm a Windows notification appears without opening the window.
3. On a project with a remote branch that has newer commits, open the project and confirm Home reports how many newer updates are available and shows the accent "Get newest" button without merging until you click it.
4. Restart Niobium with Polish, German, or Spanish selected and right-click the tray icon immediately to confirm the menu is already in that language.
