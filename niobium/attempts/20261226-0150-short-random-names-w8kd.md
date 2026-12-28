---
niobium: 1
id: 20261226-0150-short-random-names-w8kd
title: Tell files apart with four hex characters
task: 20261226-0200-build-version-one-t8wn
agent: claude-code
---
## What was tried
Every new note got four random characters from 0-9 and a-f in its file name.

## Why it failed
That is only 65,536 combinations. About one in sixty busy test runs hit the same name twice and showed an error. No note was overwritten.

## Try instead
Use letters and digits, and look whether the name is free. See `free_id` in `core/src/entry.rs`.
