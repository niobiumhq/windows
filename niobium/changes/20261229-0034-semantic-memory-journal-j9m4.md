---
niobium: 1
id: 20261229-0034-semantic-memory-journal-j9m4
created: 2026-12-29T00:34
title: Semantyczny dziennik zdarzeń zamiast gałęzi niobium-memory
agent: antigravity
size: L
type: logic
status: needs-check
proof:
  - niobium/proof/20261229-0034-semantic-memory-journal-j9m4/test.txt
---
## What changed
- Zamiast zapisywać pełne kopie plików w JSON i kopiować cały folder `niobium/` (wraz ze zrzutami ekranu) na widoczną gałąź `niobium-memory`, aplikacja zapisuje lekkie zdarzenia w `events.jsonl` i lustrzaną kopię samego dziennika pod ukrytym refem `refs/niobium/journal`.
- Przywracanie odpowiedzi po cofnięciu przez Gita odtwarza tylko zmienione pola nagłówka, zachowując nowe sekcje dopisane przez agenta.
- Cofnięcie zmiany (`Undo`), „Cofnij” z toasta (`take_back`) i przywrócenie zasad (`resolve_guard`) spójnie czyszczą dziennik, a usunięcie notatek usuwa też ukryty ref.
- `snapshot()` wczytuje rekord projektu raz zamiast trzech razy.

## How to check
1. Kliknij „Działa” na dowolnej zmianie, potem uruchom `git branch` w folderze projektu. Nie pojawia się żadna gałąź `niobium-memory`.
2. Cofnij zmianę w `niobium/` przez `git stash` i odśwież aplikację. Odpowiedź wraca automatycznie.

## Why
Widoczna gałąź `niobium-memory` zaśmiecała repozytorium i spowalniała każde kliknięcie przez odczyt wszystkich zrzutów ekranu, a porównywanie całych plików bajt po bajcie potrafiło gubić odpowiedzi przy równoległej pracy agenta.

## In plain words
Aplikacja pamięta teraz Twoje kliknięcia jako krótkie wpisy zamiast ciężkich kopii całych plików. Twoja odpowiedź wraca bez kasowania nowej pracy agenta, a lista gałęzi w Git pozostaje czysta.
