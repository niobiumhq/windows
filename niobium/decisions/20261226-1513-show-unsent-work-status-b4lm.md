---
niobium: 1
id: 20261226-1513-show-unsent-work-status-b4lm
title: Czy pokazywać, że coś nie zostało jeszcze wysłane na inne komputery?
agent: antigravity
status: decided
built: yes
files:
  - core/src/git.rs
  - core/src/project.rs
  - ui/src/screens/Home.tsx
choice: Pokazuj prosty komunikat, gdy praca jest tylko tutaj
decided_by: human
decided: 2026-12-26
---
## Why it matters
Przy pracy na kilku komputerach nie wiadomo, czy ostatnie notatki są tylko tutaj. Sprawdzenie tego w Gicie nie wymaga internetu.

## Options
### Pokazuj prosty komunikat, gdy praca jest tylko tutaj
Good: od razu widać niewysłane rzeczy, a aplikacja zostaje offline.
Bad: jedna linijka więcej na Starcie.
### Ukryj stan synchronizacji
Good: żadnych pojęć z Gita.
Bad: nie wiadomo, czy inni widzą Twoje notatki.

## Recommendation
Komunikat tylko wtedy, gdy jest coś niewysłanego.

## In plain words
Aplikacja mówi, czy notatki czekają jeszcze na tym komputerze.
