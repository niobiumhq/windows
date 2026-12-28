---
niobium: 1
id: 20261226-1512-support-more-ai-tools-q7hy
title: Które narzędzia AI Niobium ma konfigurować samo?
agent: antigravity
status: decided
built: yes
files:
  - core/src/installer.rs
  - ui/src/screens/Setup.tsx
  - ui/src/screens/Settings.tsx
choice: Wykrywaj narzędzia w projekcie, resztę zaznaczasz
decided_by: human
decided: 2026-12-26
---
## Why it matters
Konfiguracja obsługiwała Claude Code, Codex i Antigravity. Cursor, Copilot i Gemini CLI nie dostawały nic własnego.

## Options
### Wykrywaj narzędzia w projekcie, resztę zaznaczasz
Good: w folderze są tylko pliki dla narzędzi, których używasz.
Bad: trochę więcej kodu do testowania.
### Dodaj Cursor, Copilot i Gemini CLI jako pola wyboru
Good: działa z prawie każdym narzędziem od razu.
Bad: więcej plików i wyborów przy konfiguracji.
### Zostań przy trzech
Good: najmniejszy ślad w projekcie.
Bad: inne narzędzia trzeba ustawiać ręcznie.

## Recommendation
Wykrywanie plus pola wyboru.

## In plain words
Czy Niobium uczy korzystania z pamięci także inne narzędzia AI.
