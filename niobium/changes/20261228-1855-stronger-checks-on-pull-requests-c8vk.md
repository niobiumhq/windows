---
niobium: 1
id: 20261228-1855-stronger-checks-on-pull-requests-c8vk
title: GitHub sprawdza więcej, i tylko w pull requestach
agent: claude-code
size: L
type: setup
status: needs-check
proof:
  - niobium/proof/20261228-1855-stronger-checks-on-pull-requests-c8vk/local-tests.txt
---
## What changed
Sprawdzenia uruchamiają się tylko przy pull requestach. Obejmują teraz też jakość kodu, dziury w bibliotekach, każdy przycisk, układ ekranów w czterech językach i zainstalowaną aplikację na Windowsie. Automatyczne wydanie usunięto. Doszły czerwone linie o pracy bez commitów na `main`.

## How to check
1. Otwórz pull request na GitHubie. Na dole widać trzy sprawdzenia: kod i biblioteki, rdzeń i interfejs, aplikacja Windows.
2. Gdy skończą się na zielono, pobierz z nich obrazki `windows-pictures`. Widać na nich ekrany zainstalowanej aplikacji.

## Why
Chciałeś, żeby błędy w działaniu i w wyglądzie wychodziły przed scaleniem.

## In plain words
Zanim cokolwiek trafi do głównej wersji, komputer na GitHubie sam klika po aplikacji i mówi, co się zepsuło.
