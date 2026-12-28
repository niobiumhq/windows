---
niobium: 1
id: 20261226-1507-decisions-into-tasks-m2xq
title: Co ma się dziać po odpowiedzi na kartę decyzji?
agent: antigravity
status: decided
built: yes
files:
  - core/src/project.rs
  - ui/src/screens/Home.tsx
  - ui/src/screens/Detail.tsx
  - skill/SKILL.md
choice: Agent traktuje każdą nową decyzję jako czekającą pracę
decided_by: human
decided: 2026-12-26
---
## Why it matters
Wybrany kierunek był tylko zapisywany w Pamięci. Nic nie trafiało do Planu, dopóki nie dopisałeś zadania ręcznie.

## Options
### Przycisk „Zrób z tego zadanie”
Good: jedno kliknięcie dodaje zadanie, a odpowiedzi typu „zostaw jak jest” nie trafiają do Planu.
Bad: jeden dodatkowy przycisk.
### Agent traktuje każdą nową decyzję jako czekającą pracę
Good: zero klikania, wystarczy napisać agentowi „continue”.
Bad: agent może zacząć budować coś, co chciałeś tylko zanotować.
### Tylko zapisz w Pamięci
Good: Plan jest w pełni pod Twoją kontrolą.
Bad: łatwo odpowiedzieć na dziesięć kart i dziwić się, że nic się nie dzieje.

## Recommendation
Przycisk „Zrób z tego zadanie”.

## In plain words
Czy odpowiedź na kartę sama staje się zadaniem dla agenta.
