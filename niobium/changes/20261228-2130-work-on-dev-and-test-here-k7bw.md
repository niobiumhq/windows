---
niobium: 1
id: 20261228-2130-work-on-dev-and-test-here-k7bw
created: 2026-12-28T21:00
title: Praca na dev i testy na Twoim komputerze
agent: claude-code
size: M
type: setup
status: works
proof:
  - niobium/proof/20261228-2130-work-on-dev-and-test-here-k7bw/check.txt
checked: 2026-12-28T22:54
---
## What changed
Jeden skrypt sprawdza wszystko na Twoim komputerze, razem z budową instalatora i klikaniem po prawdziwej aplikacji na osobnych danych. GitHub Actions i Dependabota usunięto. Praca idzie przez gałąź `dev`, a do `main` scalasz tylko Ty.

## How to check
1. Zostaw otwarte swoje Niobium i poproś agenta o uruchomienie testów. Obok pojawia się na chwilę druga kopia, a Twoje projekty się nie zmieniają.
2. Na GitHubie otwórz pull requesty. Nowe trafiają do `dev`.

## Why
Sprawdzenia na GitHubie były drogie i wolne.

## In plain words
Testy robi Twój komputer, za darmo.
