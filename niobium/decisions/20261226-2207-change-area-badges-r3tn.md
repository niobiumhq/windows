---
niobium: 1
id: 20261226-2207-change-area-badges-r3tn
title: Czy każda zmiana ma pokazywać, jakich obszarów dotknęła?
agent: antigravity
status: decided
built: yes
files:
  - core/src/project.rs
  - ui/src/screens/Home.tsx
  - ui/src/screens/Detail.tsx
choice: Spokojne etykiety obszarów przy zmianie
decided_by: human
decided: 2026-12-26
---
## Why it matters
Etykiety typu „Wygląd” czy „Logika” dają pewność bez czytania kodu.

## Options
### Spokojne etykiety obszarów przy zmianie
Good: od razu widać, co się ruszyło, i łatwiej zauważyć niespodzianki.
Bad: jedna linijka etykiet więcej.
### Sam tekst jak teraz
Good: najczystszy układ.
Bad: trzeba otwierać Pliki.

## Recommendation
Do 3 etykiet tylko na stronie zmiany.

## In plain words
Małe podpisy mówią, czego dotknęła zmiana.
