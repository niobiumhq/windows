---
niobium: 1
id: 20261226-0150-short-random-names-w8kd
title: Rozróżniać pliki czterema znakami szesnastkowymi
task: 20261226-0200-build-version-one-t8wn
agent: claude-code
---
## What was tried
Każda nowa notatka dostawała w nazwie cztery losowe znaki z 0-9 i a-f.

## Why it failed
To tylko 65 536 kombinacji. Mniej więcej jeden na sześćdziesiąt przebiegów testów trafiał dwa razy tę samą nazwę.

## Try instead
Używaj liter i cyfr i sprawdzaj, czy nazwa jest wolna. Zobacz `free_id` w `core/src/entry.rs`.
