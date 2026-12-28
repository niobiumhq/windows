---
niobium: 1
id: 20261226-1506-launch-agent-directly-k8vn
title: Czy Niobium ma otwierać Twojego agenta, a nie tylko kopiować polecenie?
agent: antigravity
status: decided
built: yes
files:
  - app/src/main.rs
  - ui/src/screens/Home.tsx
  - ui/src/screens/Settings.tsx
choice: Otwieraj wybrane narzędzie jednym kliknięciem
decided_by: human
decided: 2026-12-26
---
## Why it matters
Każde zadanie zaczyna się od kopiowania polecenia, przełączenia okna, otwarcia agenta w dobrym folderze i wklejenia. Przy kilkudziesięciu zadaniach tygodniowo to sporo.

## Options
### Otwieraj wybrane narzędzie jednym kliknięciem
Good: jeden przycisk kopiuje polecenie i otwiera narzędzie w folderze projektu, a aplikacja nadal jest offline.
Bad: polecenie wklejasz sam, a każde narzędzie otwiera się inaczej.
### Zostaw samo kopiowanie
Good: działa z każdym agentem i nie wymaga ustawiania.
Bad: za każdym razem trzeba przełączać okna.
### Uruchamiaj agenta w panelu w Niobium
Good: widać pracę agenta i wynik w jednym oknie.
Bad: dużo bardziej złożona aplikacja, która i tak nie obejmie agentów z przeglądarki i IDE.

## Recommendation
Otwieraj narzędzie jednym kliknięciem, a obok zostaw przycisk kopiowania.

## In plain words
Niobium może samo uruchomić Twoje narzędzie w folderze projektu.
