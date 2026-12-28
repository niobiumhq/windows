---
niobium: 1
id: 20261226-2210-plan-tasks-and-decisions-k8mn
title: Complete new Plan tasks and bring decided features live
agent: antigravity
size: L
type: ui
status: failed
proof:
  - niobium/proof/20261226-2210-plan-tasks-and-decisions-k8mn/tests.txt
checked: 2026-12-26T22:13
---
## What changed
All twelve new Plan tasks and all actionable decisions from your Decide cards (except the Sync button, which waits on updating the offline red line in `RULES.md`) are now live in Niobium v0.1:

- **Dark mode, animations & React Bits polish**: Fixed dark mode contrast across glass bars, cards, buttons and toasts; repaired zoom open/close animations with a clean backdrop so there is no background color flash; replaced the toggle animation with a smooth GPU slide; unified animation speed and spring curves across the app; and added calm pointer-tracking spotlight cards and soft blur-to-sharp headings.
- **Lighter taskbar logo & Light Mode logo**: Made the Niobium N icon brighter so the letter reads clearly on the Windows taskbar, regenerated all PNG and ICO icons, and added a light-style logo that appears automatically in Light Mode.
- **Plan, Memory & Files upgrades**: Added one-click Delete buttons (with Take Back) to Plan tasks, Decisions, Graveyard and Thoughts; added automatic cleanup of confirmed done tasks (configurable in Settings, default 14 days); changed Files from a flat list to an interactive collapsible folder tree; removed the "Habit Garden" sample project; and deleted the 6 old merged GitHub branches.
- **Decided features now live**:
  - **Guided check-in** button on Home that walks through every waiting change and decision and ends with one ready message to copy to your agent.
  - **One-screen Setup** with good defaults and auto-detection + checkboxes for Claude Code, Codex/Antigravity, Cursor, GitHub Copilot, and Gemini CLI.
  - **Ctrl+V screenshot pasting** with live preview and remove button in "Doesn't work", Thoughts, and Ctrl+Alt+N Quick thought.
  - **Unified Go back in time + Save film**: A "Save film" button now lives right inside Go back in time.
  - **Fewer Home nudges & unsent status**: Home now shows only protective warnings (red lines and passwords) plus a calm offline line when local commits or a side branch haven't been sent yet; missing notes and older checks moved to History.
  - **One-click agent launch, calm notifications, smarter planner & skill update**: Choose your tool in Settings to copy the prompt and open it in one click, turn on calm Windows notifications when agents finish, let the Model planner learn from your real "Works" verdicts, and updated the agent skill so agents treat newly decided cards as waiting work.
  - Added 4 new suggestion cards in Decide.

## How to check
1. Switch between Light and Dark mode in Settings. Check that the logo switches to light style in Light Mode, dark mode cards and bars look crisp, and switches slide smoothly without jumping.
2. Open any item from Home or Plan. Check that the zoom transition opens and closes cleanly without a background color flash.
3. Hover over a task in Plan or a card in Memory and click the trash icon. It removes the item and offers "Take back".
4. Open Files. Check that your project appears as a collapsible folder tree instead of a flat list.
5. Click "Check in" on Home to try the guided walk-through, press Ctrl+V in a thought or "Doesn't work" to paste a screenshot, and open "Go back in time" to see the "Save film" button.
6. Open Settings to see Calm notifications, Clean up done tasks, Open agent in one click, and Look for updates.

## Why
You listed twelve visual, organizational and cleanup tasks on the Plan and answered all seventeen Decide cards to shape how Niobium should feel and work before any public release.

## In plain words
The app now looks cleaner in both light and dark mode, moves with one smooth rhythm, lets you delete and auto-tidy tasks, shows files as a real folder tree, and brings all of your chosen Decide features to life while staying on v0.1.
