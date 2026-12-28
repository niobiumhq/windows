---
niobium: 1
id: 20261226-1715-new-versions-k3rb
title: Skąd ludzie mają wiedzieć o nowej wersji?
agent: claude
status: decided
built: yes
files:
  - ui/src/screens/Settings.tsx
choice: Przycisk otwierający stronę z wydaniami
decided_by: human
decided: 2026-12-26
---
## Why it matters
Aplikacja nie łączy się z siecią, więc sama nikomu nie powie o poprawce.

## Options
### Przycisk otwierający stronę z wydaniami
Good: aplikacja zostaje offline, a stronę otwiera przeglądarka.
Bad: trzeba pamiętać, żeby zajrzeć.
### Automatyczne aktualizacje
Good: wszyscy dostają poprawki.
Bad: wymaga dostępu do sieci.
### Nic w aplikacji
Good: nie ma czego budować.
Bad: wielu zostanie na starej wersji.

## Recommendation
Przycisk w Ustawieniach.

## In plain words
Jedno kliknięcie pokazuje, czy jest coś nowszego.
