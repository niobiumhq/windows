---
niobium: 1
id: 20261227-2119-which-languages-d4ng
title: Which languages should Niobium speak?
agent: claude-code
status: decided
built: yes
files:
  - ui/src/lib/i18n.ts
  - ui/src/screens/Settings.tsx
choice: English, Polish, German and Spanish
decided_by: human
decided: 2026-12-27
---
## Why it matters
Earlier the choice was English only (card 20261226-1505-polish-and-english-ui-p4rk). You have now asked for four languages with natural wording.

## Options
### English, Polish, German and Spanish
Good: more people can use the app in their own words.
Bad: every new text needs three translations. A test stops the build when one is missing.
### Keep English only
Good: nothing to keep in step.
Bad: harder for people who don't work in English.

## Recommendation
Four languages. The app follows Windows and Settings lets you choose. Text for agents stays English.

## In plain words
The menus and messages appear in your language. What you and your agents wrote is not translated.
