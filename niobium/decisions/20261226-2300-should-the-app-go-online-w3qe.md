---
niobium: 1
id: 20261226-2300-should-the-app-go-online-w3qe
title: Jak ma działać synchronizacja z GitHubem?
agent: claude
status: decided
built: yes
files:
  - core/src/api.rs
  - ui/src/lib/store.ts
choice: "Automatyczna w apce, i automatyczna agentowa: W apce automatycznie po zmianach w notatkach, decyzjach, planach itd. lokalnie w apce automatycznie jest wysyłana do repo projektu bez kodu projektu. Natomiast gdy agenci zmieniają kod aplikacji lub pliki Niobium to tworzą sami commit gdzie u użytkownika sama pobiera się najnowsza wersja."
decided_by: human
decided: 2026-12-27
---
## Why it matters
Synchronizacja przez GitHub to kluczowa funkcja: dzięki niej notatki są takie same na każdym komputerze. Dziś jest włączona automatycznie i potrafi zostawić kod w połowie scalony po konflikcie. Wysyła całą gałąź, nie tylko notatki. Wcześniej wybrałeś przycisk „Sync” i zgodę na synchronizację samego Gita, bez śledzenia i chmury. Ta karta łączy tamte dwie (kto wysyła notatki, czerwona linia o sieci).

## Options
### Automatyczna i bezpieczna
Good: nic nie klikasz, a apka zatrzymuje się zawsze, gdy nie da się pobrać bez konfliktu.
Bad: commity z tej gałęzi wychodzą na GitHub same.
### Tylko przycisk, też bezpieczna
Good: nic nie wychodzi bez Twojego kliknięcia.
Bad: łatwo zapomnieć i drugi komputer ma stare notatki.

## Recommendation
Automatyczna i bezpieczna, z widocznym stanem i możliwością wyłączenia.

## In plain words
Listonosz chodzi sam, ale nigdy nie zostawia paczki rozerwanej na progu.
