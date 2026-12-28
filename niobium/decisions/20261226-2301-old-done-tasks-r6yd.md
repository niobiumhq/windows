---
niobium: 1
id: 20261226-2301-old-done-tasks-r6yd
title: Co robić ze starymi zrobionymi zadaniami?
agent: claude-code
status: decided
built: yes
choice: Kasuj zadania Done, a niesprawdzone i niezaczęte zostaw
decided_by: human
files:
  - core/src/project.rs
  - ui/src/screens/Settings.tsx
---
## Why it matters
Prosiłeś o sprzątanie zrobionych zadań. Aplikacja kasowała też te, których nie potwierdziłeś.

## Options
### Kasuj zadania Done, a niesprawdzone i niezaczęte zostaw
Good: Plan i folder pozostają krótkie.
Bad: historia skończonego zadania znika z folderu (zostaje w Gicie).
### Ukrywaj, ale zachowuj pliki
Good: nic nie ginie.
Bad: folder niobium rośnie.
### Kasuj tylko po naciśnięciu przycisku
Good: widzisz, co się dzieje.
Bad: trzeba pamiętać o klikaniu.

## Recommendation
Ukrywaj zamiast kasować.

## In plain words
Zrobione zadania do kosza czy do szuflady.

## Why this one
Twoje słowa: „Ma kasować zadania Done, te które wymagają sprawdzenia lub nie są zaczęte mają wisieć.”
