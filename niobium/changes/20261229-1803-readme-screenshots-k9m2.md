---
niobium: 1
id: 20261229-1803-readme-screenshots-k9m2
created: 2026-12-29T18:03
title: Nowe zrzuty ekranu w README (z lżejszym demo.webp)
task: 20261229-1527-readme-pictures-old-logo-n2rd
agent: antigravity
size: S
type: ui
status: needs-check
proof:
  - docs/images/home-dark.webp
  - docs/images/home-light.webp
  - docs/images/demo.webp
---
## What changed
Wszystkie 6 obrazów w `docs/images/` zostało podmienionych na świeże zrzuty z aktualnej aplikacji (`home-dark`, `home-light`, `back-in-time`, `why`, `film`, `demo`). Animowany `demo.webp` został odchudzony z `2,30 MB` do `114 KB` (−95%). Poprawiono też podpis pod `why.webp` w `README.md` (`style.css` zamiast `storage.js`).

Pliki SVG w `docs/brand/` nadal mają stary znak i nie są używane w `README.md`.

## How to check
1. Otwórz `README.md` na GitHubie lub w podglądzie — wszystkie obrazki pokazują aktualny wygląd aplikacji i nowe logo.
2. Animowany `docs/images/demo.webp` płynnie przełącza 5 widoków aplikacji i ładuje się znacznie szybciej.

## Why
Poprzednie zrzuty pochodziły z 27 grudnia (sprzed nowego logo i poprawek UX), a `demo.webp` zajmował 2,3 MB.

## In plain words
`README.md` pokazuje teraz aktualną wersję aplikacji i ładuje się dużo szybciej.
