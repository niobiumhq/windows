---
niobium: 1
id: 20261229-1617-move-site-and-gitignore-s4gh
created: 2026-12-29T16:17
title: Strona przeniesiona do niobiumhq.github.io i porządek w .gitignore
agent: antigravity
size: M
type: setup
status: needs-check
proof:
  - niobium/proof/20261229-1617-move-site-and-gitignore-s4gh/lighthouse.txt
---
## What changed
Strona internetowa została przeniesiona z folderu `site/` do nowego, prywatnego repozytorium `niobiumhq/niobiumhq.github.io` (żeby działała pod adresem `https://niobiumhq.github.io/` zamiast `/windows/`). Commity dodające `site/` w `niobiumhq/windows` zostały cofnięte bez ruszania Twoich zapisanych odpowiedzi z aplikacji.

W nowym repozytorium strona przeszła pełną optymalizację SEO, wydajności i widoczności dla narzędzi AI: obrazy PNG zamienione na WebP + warianty responsywne `660w`, lżejsze fonty Inter (`wght` normal tylko `latin` + `latin-ext`) z `preload`, style CSS wstrzyknięte w `<head>`, `robots.txt`, `sitemap.xml`, `llms.txt`, `404.html`, `manifest.webmanifest`, ikony PNG, dane strukturalne JSON-LD oraz dyskretny pasek propozycji języka zamiast automatycznego przekierowania.

Dodatkowo uporządkowany został plik `.gitignore` w `niobiumhq/windows` (usunięte powtórzenia, dodane zabezpieczenia przed przypadkowym dodaniem `.env`, kluczy, plików edytora i raportów testów).

## How to check
1. Otwórz repozytorium `niobiumhq/niobiumhq.github.io` na GitHubie — strona jest tam gotowa (prywatna) z czystym adresem głównym `/`.
2. W folderze `D:\Projects\niobiumhq.github.io` uruchom `npm run build` i `npm test` — wszystkie 15 testów Playwright + `axe-core` przechodzą.
3. Sprawdź w `niobiumhq/windows`, że folder `site/` zniknął z `dev` (oraz z otwartego PR do `main`), a `.gitignore` zawiera nowe reguły.

## Why
Adres `https://niobiumhq.github.io/` jest czystszy i lepszy dla wyszukiwarek (pliki `robots.txt`, `sitemap.xml` i `llms.txt` w katalogu głównym domeny), a oddzielenie strony utrzymuje repozytorium aplikacji Windows w porządku.

## In plain words
Strona ma teraz własny dom pod krótszym adresem, ładuje się o ponad 40% lżej i zdobywa 100/100/100/100 w Lighthouse, a w repozytorium aplikacji nie zalegają już jej pliki.
