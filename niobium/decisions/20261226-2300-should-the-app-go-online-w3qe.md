---
niobium: 1
id: 20261226-2300-should-the-app-go-online-w3qe
title: Should Niobium itself go online at all?
agent: claude-code
status: open
files:
  - core/src/api.rs
  - ui/src/lib/store.ts
---
## Why it matters
Earlier you picked a Sync button. Today you wrote "no network access in the app". The app now does more than either: it syncs by itself, on by default, and sends your whole branch, not only notes. A sync that hits a conflict leaves your code half-merged and says nothing.

## Options
### No, remove Sync
Good: the app never goes online. Nothing leaves your PC because of a click in Niobium. Your agents already pull and push.
Bad: notes reach your other computer only when an agent (or you) pushes.
### A Sync button, only when I click
Good: one click to get and send notes. It can be made safe: stop before a conflict and say so.
Bad: the app talks to the internet, and it sends every saved commit on the branch, code included.
### Keep automatic sync
Good: nothing to press.
Bad: code leaves your PC without you asking. A conflict can happen while you are not looking.

## Recommendation
Remove Sync. It matches what you wrote today, and it is the only option that cannot break your code.

## In plain words
Either Niobium stays a notebook that never calls anyone, or it gets a post button. Today it posts your letters by itself.
