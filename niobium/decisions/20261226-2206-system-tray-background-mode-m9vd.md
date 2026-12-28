---
niobium: 1
id: 20261226-2206-system-tray-background-mode-m9vd
title: Czy po zamknięciu Niobium ma działać dalej przy zegarku?
agent: antigravity
status: decided
built: yes
files:
  - app/src/main.rs
  - ui/src/screens/Settings.tsx
choice: Chowaj do zasobnika po zamknięciu (można wyłączyć)
decided_by: human
decided: 2026-12-26
---
## Why it matters
Skrót Ctrl+Alt+N i powiadomienia działają tylko, gdy aplikacja jest uruchomiona.

## Options
### Chowaj do zasobnika po zamknięciu (można wyłączyć)
Good: skrót i powiadomienia działają cały czas.
Bad: trochę pamięci, dopóki nie zamkniesz z ikony.
### Zawsze zamykaj
Good: prosto i przewidywalnie.
Bad: koniec powiadomień i skrótu.

## Recommendation
Chowaj, z przełącznikiem w Ustawieniach.

## In plain words
Krzyżyk chowa Niobium do małych ikon przy zegarku.
