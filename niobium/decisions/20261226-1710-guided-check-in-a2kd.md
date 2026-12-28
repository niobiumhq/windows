---
niobium: 1
id: 20261226-1710-guided-check-in-a2kd
title: Dodać przegląd krok po kroku zakończony jedną wiadomością do agenta?
agent: claude
status: decided
built: yes
files:
  - ui/src/screens/Home.tsx
  - core/src/share.rs
choice: Przegląd krok po kroku
decided_by: human
decided: 2026-12-26
---
## Why it matters
Czeka kilka zmian naraz i nic nie mówi, kiedy skończyłeś ani co przekazać agentowi.

## Options
### Przegląd krok po kroku
Good: jeden przycisk prowadzi przez wszystko i na końcu daje gotową wiadomość.
Bad: jeden ekran więcej.
### Tylko przycisk po ostatniej odpowiedzi
Good: mało do zbudowania.
Bad: brak prowadzenia po aplikacji.
### Zostaw jak jest
Good: nic nowego do nauki.
Bad: sam pamiętasz, co powiedzieć agentowi.

## Recommendation
Przegląd krok po kroku. Po to jest ta aplikacja.

## In plain words
Sprawdzasz wszystko za jednym posiedzeniem i oddajesz wynik jednym kliknięciem.
