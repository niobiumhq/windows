---
id: 20261229-0041-localized-lean-prompts-p5n2
title: Lean localized agent prompts and post-failure prompt bar
status: needs-check
created: 2026-12-29T00:41:21+01:00
agent: antigravity
proof:
  - niobium/proof/20261229-0041-localized-lean-prompts-p5n2/test.txt
files:
  - core/src/share.rs
  - core/src/api.rs
  - core/tests/loop.rs
  - ui/src/parts/Answer.tsx
  - ui/src/screens/Home.tsx
  - ui/src/screens/Detail.tsx
  - ui/src/screens/CheckIn.tsx
  - ui/src/screens/Roadmap.tsx
  - ui/src/screens/Share.tsx
  - ui/src/parts/Undo.tsx
  - ui/src/screens/Timeline.tsx
  - ui/src/lib/lang/app.ts
---

## What changed
- Streamlined `start_prompt` in `core/src/share.rs` to 1-2 focused sentences (task title, file path, and optional previous-try note) instead of duplicating `RULES.md`, decisions, attempts, and inbox notes that agents already read via the `niobium-context` skill.
- Added `failed_prompt` command (`core/src/api.rs`, `core/src/share.rs`) and an inline post-failure action bar in `WentWrong` (`ui/src/parts/Answer.tsx`) so clicking "Doesn't work" immediately offers "Copy prompt for agent" (and "Open {tool}" on desktop) with the user's exact failure reason, suggestion, and recorded attempt file path.
- Localized `start_prompt`, `failed_prompt`, `helper_prompt` (including a new `sync` kind replacing the hardcoded English string in `Home.tsx`), `passport` (Share summary), and `CheckIn.tsx` handoff messages into English, Polish, German, and Spanish matching the active app language.
- Updated `Share.tsx` heading bolding regex to support Unicode uppercase letters in localized summaries.

## How to check
1. Switch the app language to Polish (or German/Spanish) in Settings.
2. Open Home and copy a start prompt for a planned task; confirm it is in the selected language, short (1-2 sentences with the task file path), and does not dump `RULES.md`.
3. Click "Doesn't work" on a change, type a reason, and click "Send it back"; confirm the prompt bar appears right away with "Copy prompt for agent" (and "Open {tool}" if configured) containing your exact reason and the recorded attempt path.
4. Open Share and confirm the summary headings are localized in the selected language.
5. Complete a Check-in session and confirm the final handoff message is localized and concise.
