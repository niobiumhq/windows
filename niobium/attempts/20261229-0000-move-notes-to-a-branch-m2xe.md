---
niobium: 1
id: 20261229-0000-move-notes-to-a-branch-m2xe
created: 2026-12-28T23:11
title: Przenieść folder niobium na osobną gałąź
task: 20261229-0005-answers-survive-agents-p7dc
agent: claude-code
---
## What was tried
Folder niobium jako osobne drzewo robocze gałęzi pamięci, pomijane przez resztę projektu.

## Why it failed
Przełączenie na gałąź, która ma jeszcze niobium w sobie, po cichu nadpisuje te pliki, a powrót je usuwa.

## Try instead
Pliki zostają w projekcie, a aplikacja trzyma ich kopię na osobnej gałęzi i przywraca odpowiedzi.
