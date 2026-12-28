---
niobium: 1
id: 20261226-1512-support-more-ai-tools-q7hy
title: Which AI coding tools should Niobium set up automatically?
agent: antigravity
status: decided
built: yes
files:
  - core/src/installer.rs
  - ui/src/screens/Setup.tsx
  - ui/src/screens/Settings.tsx
choice: Auto-detect tools in the project, with checkboxes for the rest
decided_by: human
decided: 2026-12-26
---
## Why it matters
Right now Setup wires up Claude Code, Codex and Antigravity. If you also try Cursor, GitHub Copilot or Gemini CLI on a project, those tools may read the lines in `AGENTS.md`, but Setup adds nothing made for them.

## Options
### Auto-detect tools in the project, with checkboxes for the rest
Good: zero clutter in your folder — adds files only for tools you actually use, while supporting Cursor, Copilot and Gemini CLI too.
Bad: slightly more setup code to keep tested.
### Add Cursor, Copilot and Gemini CLI as checkboxes in Setup
Good: works across almost every major AI coding tool from day one.
Bad: adds a few more files and choices during Setup.
### Stick to Claude Code, Codex and Antigravity
Good: smallest footprint and matches the tools you already use.
Bad: other AI tools need manual setup if you ever try them.

## Recommendation
Auto-detect tools in the project, with optional checkboxes in Setup and Settings for Cursor, Copilot and Gemini CLI.

## In plain words
This decides whether Niobium only sets up Claude Code, Codex and Antigravity, or also teaches other AI coding tools like Cursor and Copilot how to use your project's memory.
