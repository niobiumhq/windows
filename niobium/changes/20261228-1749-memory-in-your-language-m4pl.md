---
niobium: 1
id: 20261228-1749-memory-in-your-language-m4pl
title: Agenci piszą w Twoim języku, a pamięć projektu jest uporządkowana
task: 20261228-1749-agents-write-in-your-language-a4lg
agent: claude-code
size: M
type: logic
status: needs-check
proof:
  - niobium/proof/20261228-1749-memory-in-your-language-m4pl/tests.txt
---
## What changed
Język wybrany w Ustawieniach trafia do pliku `niobium/LANGUAGE.md`, a agenci piszą w nim karty, kroki sprawdzania i stan projektu. Pamięć tego projektu jest po polsku: 27 wpisów o zmianach połączono w 8, a trzy stare karty decyzji weszły w nowsze.

## How to check
1. W Ustawieniach wybierz język. W projekcie pojawia się plik `niobium/LANGUAGE.md` z jego nazwą.
2. Poproś agenta o małą zmianę. Wpis o niej i kroki sprawdzania są w tym języku.
3. Otwórz Historię i Pamięć w tym projekcie. Wpisy są po polsku.

## Why
Napisałeś w myśli, że karty „Sprawdź”, „Zdecyduj” i „Następny krok” mają być w języku z Ustawień.

## In plain words
Agent dostaje kartkę z nazwą języka i w nim do Ciebie pisze. To, co już napisane, nie tłumaczy się samo.
