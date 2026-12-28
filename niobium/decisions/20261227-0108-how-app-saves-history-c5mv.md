---
niobium: 1
id: 20261227-0108-how-app-saves-history-c5mv
title: Jak często kliknięcia w Niobium mają trafiać do historii Gita?
status: decided
built: yes
agent: claude-code
files:
  - core/src/project.rs
  - core/src/git.rs
choice: Zapisuj notatki razem z następnym commitem agenta
decided_by: human
decided: 2026-12-27
---
## Why it matters
Każde kliknięcie robiło osobny commit i zasypywało historię.

## Options
### Zapisuj notatki razem z następnym commitem agenta
Good: aplikacja nie robi żadnych commitów.
Bad: do tego czasu kliknięcia są tylko na tym komputerze.
### Commit za każde kliknięcie
Good: nic nie ginie.
Bad: historia pełna wpisów „Plan: …”.
### Łącz kliknięcia w jeden commit
Good: mało szumu i bezpiecznie.
Bad: przez chwilę zmiana nie jest w historii.

## Recommendation
Łącz kliknięcia.

## In plain words
Jeden wpis w dzienniku zamiast kartki za każdy ptaszek.
