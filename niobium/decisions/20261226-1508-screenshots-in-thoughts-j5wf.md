---
niobium: 1
id: 20261226-1508-screenshots-in-thoughts-j5wf
title: Czy można wkleić zrzut ekranu do myśli albo zgłoszenia „Nie działa”?
agent: antigravity
status: decided
built: yes
files:
  - core/src/project.rs
  - ui/src/parts/Answer.tsx
  - ui/src/parts/Overlays.tsx
  - ui/src/screens/Quick.tsx
choice: Wklejanie zrzutów przez Ctrl+V
decided_by: human
decided: 2026-12-26
---
## Why it matters
Zrzut pokazuje agentowi błąd w wyglądzie szybciej i dokładniej niż opis.

## Options
### Wklejanie zrzutów przez Ctrl+V
Good: agent widzi dokładnie to, co Ty.
Bad: w `niobium/proof/` przybywa obrazków.
### Tylko tekst
Good: mała historia projektu i żadnego ryzyka wklejenia czegoś prywatnego.
Bad: błędy wyglądu trudno opisać słowami.

## Recommendation
Ctrl+V z podglądem i przyciskiem usuwania.

## In plain words
Wklejasz obrazek zepsutego ekranu do notatki dla agenta, jak w komunikatorze.
