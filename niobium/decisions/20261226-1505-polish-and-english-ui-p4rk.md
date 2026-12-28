---
niobium: 1
id: 20261226-1505-polish-and-english-ui-p4rk
title: Should Niobium speak Polish as well as English?
agent: antigravity
status: decided
built: yes
files:
  - ui/src/lib/text.ts
  - ui/src/screens/Settings.tsx
choice: Keep English only for now
decided_by: human
decided: 2026-12-26
---
## Why it matters
Every screen, button and message in the app is currently English only, even though you can write your own thoughts and tasks in Polish.

## Options
### Polish and English switch in Settings
Good: feels natural in Polish, and you can switch to English in one click for screenshots or sharing.
Bad: every new button or message needs two translations.
### Polish app, English files for agents
Good: you read Polish on screen, while agents still get universal English instructions in the project folder.
Bad: if you open raw files in `niobium/`, they are in English.
### Keep English only for now
Good: fastest to build and nothing can go out of sync between languages.
Bad: less comfortable if you prefer working in Polish.

## Recommendation
Add a Polish and English switch in Settings, while keeping agent skill files in English so every AI tool understands them equally well.

## In plain words
This decides whether the app's menus and buttons stay English-only or can also be shown in Polish.
