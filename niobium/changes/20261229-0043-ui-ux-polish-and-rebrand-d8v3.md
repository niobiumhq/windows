---
id: 20261229-0043-ui-ux-polish-and-rebrand-d8v3
title: Rebrand to niobiumhq, motion/UI polish, compare slider, and Quick Thought picker
status: needs-check
created: 2026-12-29T00:43:53+01:00
agent: antigravity
proof:
  - niobium/proof/20261229-0043-ui-ux-polish-and-rebrand-d8v3/test.txt
files:
  - app/tauri.conf.json
  - app/Cargo.toml
  - app/src/main.rs
  - Cargo.toml
  - core/src/desktop.rs
  - core/src/project.rs
  - DESIGN.md
  - docs/format.md
  - docs/windows.md
  - README.md
  - skill/FOLDER.md
  - niobium/README.md
  - niobium/STATE.md
  - ui/src/App.tsx
  - ui/src/lib/motion.ts
  - ui/src/parts/Answer.tsx
  - ui/src/parts/Overlays.tsx
  - ui/src/parts/Proof.tsx
  - ui/src/screens/Detail.tsx
  - ui/src/screens/Files.tsx
  - ui/src/screens/Home.tsx
  - ui/src/screens/Memory.tsx
  - ui/src/screens/Quick.tsx
  - ui/src/screens/Roadmap.tsx
  - ui/src/screens/Settings.tsx
  - ui/src/screens/Setup.tsx
  - ui/src/styles/controls.css
  - ui/src/styles/page.css
  - ui/src/lib/lang/app.ts
  - ui/src/lib/lang/screens.ts
---

## What changed
- Updated app identifier to `io.github.niobiumhq.windows` (`app/tauri.conf.json`, `core/src/desktop.rs`, `docs/format.md`) with automatic one-time AppData migration from `io.github.natekk8.niobium-context` in `app/src/main.rs`.
- Updated GitHub organization URLs from `niobiumorg` to `niobiumhq` across `Cargo.toml`, `app/Cargo.toml`, `app/tauri.conf.json`, `Settings.tsx`, `README.md`, `docs/windows.md`, `skill/FOLDER.md`, and `niobium/README.md`.
- Polished motion and removed AI-slop patterns (documented in `DESIGN.md` in the same commit): instant `Ctrl+K` Finder and tab/screen switches, removed decorative stagger delays on reading pages and pointer-tracking glow on Setup, tightened pop springs (`bounce: 0.14`) and initial scales (`0.88`–`0.92`), gated button hover states with `@media (hover: hover) and (pointer: fine)`, and replaced middle-dot metadata chrome in `Memory.tsx`.
- Added an interactive Before/After image comparison slider in `Proof.tsx` when two or more screenshots are attached, and a project selector dropdown in `Quick.tsx` when multiple projects exist.
- Added `Gemini CLI` to `launchTool` in Settings and `core/src/desktop.rs`.
- Improved `Files.tsx` (per-project last-opened file memory + notice when hitting the 400-file cap), `Home.tsx` (Unicode sentence splitting, clean empty-options decision fallback, quiet side-branch notice on `dev`/`develop`), and `core/src/project.rs` (all secrets per file reported, bare folder names watched in red lines, stale check expanded to 40 confirmed changes).
- Updated `niobium/STATE.md` with current status.

## How to check
1. Press `Ctrl+K` and switch sidebar tabs: both should respond immediately without decorative entrance lag.
2. Open a change with 2+ screenshots attached and click "Compare before and after" to drag the comparison slider.
3. Press `Ctrl+Alt+N` with multiple projects known and confirm you can choose which project receives the quick thought.
4. Open Settings -> Agents -> "Open my agent" and confirm `Gemini CLI` is listed, and "Look for updates" points to `github.com/niobiumhq/windows/releases`.
5. Launch the app and confirm existing projects/settings migrate automatically from the old AppData folder.
