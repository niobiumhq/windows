---
niobium: 1
id: 20261227-1420-project-names-cannot-run-commands-s3qk
agent: claude-code
size: M
type: logic
title: "Bezpieczeństwo: nic nie ginie i projekt nie uruchomi poleceń"
status: works
proof:
  - niobium/proof/20261227-1420-project-names-cannot-run-commands-s3qk/security.txt
  - niobium/proof/20261227-1340-browser-tests-work-again-h6rw/browser-tests.txt
  - niobium/proof/20261227-1340-browser-tests-work-again-h6rw/blue-after.jpg
  - niobium/proof/20261227-1340-browser-tests-work-again-h6rw/red-after.jpg
  - niobium/proof/20261227-1530-work-is-not-lost-or-leaked-t4hm/tests.txt
  - niobium/proof/20261227-1600-cleanup-and-agent-files-are-honest-j6qn/tests.txt
  - niobium/proof/20261227-1700-big-and-broken-files-are-handled-s4bf
checked: 2026-12-28T17:32
---
## What changed
Zamknięto trzy drogi, którymi obcy projekt mógł uruchomić coś na komputerze. Myśli i szybkie kliknięcia nie giną, prywatne pliki nie trafiają do historii, a sprzątanie usuwa tylko zadania potwierdzone przez Ciebie. Za duże i uszkodzone pliki pokazują jasny komunikat. Testy w przeglądarce znów działają.

Połączone wpisy: `20261227-1420-project-names-cannot-run-commands-s3qk`, `20261227-1340-browser-tests-work-again-h6rw`, `20261227-1530-work-is-not-lost-or-leaked-t4hm`, `20261227-1600-cleanup-and-agent-files-are-honest-j6qn`, `20261227-1700-big-and-broken-files-are-handled-s4bf`. Pełne wersje są w historii Gita.

## How to check
1. Dodaj czerwoną linię, otwórz projekt ponownie. Linia nadal jest.
2. Włóż plik ponad 50 MB i użyj „Zapisz moją pracę”. Widać, który plik jest za duży, i nic się nie zapisuje.
3. Oznacz zadanie jako zrobione tylko w pliku. Sprzątanie go nie usuwa.

## Why
Niobium ma otwierać także cudze projekty, więc nie może ufać ich treści ani gubić Twojej pracy.

## In plain words
Gdy jest ryzyko, aplikacja zostawia pliki w spokoju i mówi, dlaczego się zatrzymała.
