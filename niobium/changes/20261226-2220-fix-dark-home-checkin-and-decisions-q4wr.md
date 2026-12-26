---
niobium: 1
id: 20261226-2220-fix-dark-home-checkin-and-decisions-q4wr
title: Fix dark mode background, Habit Garden cleanup, Home & Check-in layout, and new decisions
task: 20261226-2213-fix-complete-new-plan-tasks-and-brin-7dzi
agent: antigravity
size: L
type: ui
status: works
proof:
  - niobium/proof/20261226-2220-fix-dark-home-checkin-and-decisions-q4wr/home-dark.png
  - niobium/proof/20261226-2220-fix-dark-home-checkin-and-decisions-q4wr/home-light.png
  - niobium/proof/20261226-2220-fix-dark-home-checkin-and-decisions-q4wr/files-tree-dark.png
checked: 2026-12-26T22:23
---
## What changed
Fixed every item reported in your Windows 11 check and implemented all 4 newly decided cards:

- **Dark mode background on Windows 11**: Fixed the CSS override where Windows 11 Mica forced a transparent window background in Dark Mode, and synced the native WebView2 window background color in `app/src/main.rs` so switching to Dark Mode turns the whole window dark immediately.
- **Habit Garden completely removed**: Startup now also removes any leftover `Habit Garden` entries from your saved project list and deletes the legacy `samples` folder on disk.
- **No-scroll Home layout & redesigned Check-in**: Tightened Home spacing so the header, main stage, and bottom ribbon fit cleanly in one screen without scrolling, and redesigned Check-in with a spacious card and a full-size floating bottom dock for `Works` / `Doesn't work`.
- **4 new Decide cards now live**:
  - **Git Sync button**: Added a one-click `Sync` button next to the unsent-work status on Home (`git pull --no-rebase --no-edit` + `git push` only when clicked).
  - **Windows system tray mode**: Closing the window now tucks Niobium into the Windows tray (with `"Open Niobium"` and `"Quit Niobium"` menu items, plus an opt-out toggle in Settings).
  - **Calm area badges on Change pages**: Change detail headers now show up to 3 plain-words area badges (such as `Screens`, `Look & layout`, `Core logic`).
  - **Quick keyboard navigation**: Added `J`/`K` (or Up/Down), `Enter` to open, and `Delete` (on Plan, with Take Back) on Plan and History.

## How to check
1. Open Settings and switch between Light and Dark mode. The entire window background turns dark immediately even if Windows is in Light Mode.
2. Open the project switcher or Welcome screen. "Habit Garden" is gone.
3. Look at Home in a normal window. The greeting, main stage, and bottom timeline ribbon fit cleanly on one screen, and a `Sync` button appears when local commits haven't been sent yet.
4. Click `Check in` when items are waiting. You see a full, spacious card with a floating bottom dock for `Works` and `Doesn't work`.
5. Close the window with X. Niobium stays quietly in the Windows tray (you can turn this off in Settings).
6. On Plan or History, press `J` and `K` to highlight items and `Enter` to open them; open any Change to see its area badges.

## Why
Your Windows 11 test caught that Mica kept the window white in Dark Mode, leftover `Habit Garden` data remained in `projects.json`, Home scrolled slightly, and Check-in needed a clearer layout—and you answered all 4 new Decide cards.

## In plain words
Dark mode now truly turns the whole window dark on Windows 11, Habit Garden is completely cleaned out, Home fits cleanly on one screen, Check-in feels roomy and clear, and your four new Decide choices (Sync button, Windows tray mode, area badges, and keyboard shortcuts) are live.
