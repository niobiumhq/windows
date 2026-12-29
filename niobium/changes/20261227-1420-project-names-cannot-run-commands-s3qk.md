---
niobium: 1
id: 20261227-1420-project-names-cannot-run-commands-s3qk
title: Bezpieczeństwo i żadnej utraconej pracy
agent: claude-code
size: L
type: logic
status: works
proof:
  - niobium/proof/20261227-1420-project-names-cannot-run-commands-s3qk/security.txt
checked: 2026-12-28T17:32
---
## What changed
Po audycie całego kodu zamknięto trzy drogi, którymi obcy projekt mógł uruchomić coś na komputerze. Myśli i szybkie kliknięcia nie giną, prywatne pliki nie trafiają do historii, a sprzątanie usuwa tylko potwierdzone zadania.

## How to check
1. Dodaj czerwoną linię i otwórz projekt ponownie. Linia nadal jest.
2. Włóż plik ponad 50 MB i kliknij „Zapisz moją pracę”. Widać, który plik jest za duży.

## Why
Niobium otwiera też cudze projekty, więc nie może ufać ich treści.

## In plain words
Cudzy projekt nie zrobi Ci krzywdy, a Twoja praca nie zniknie.
