---
niobium: 1
project: Niobium
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-29
agent: antigravity
next: 20261228-1749-try-installer-on-windows-t4in
---
## Where we are
Aplikacja działa w czterech językach (wersja 0.1.0, przed pierwszym wydaniem). Identyfikator aplikacji został zmieniony na `io.github.niobiumhq.windows` (z automatyczną migracją danych z `io.github.natekk8.niobium-context`), a organizacja na `niobiumhq`.

W `dev` czekają na Twoje sprawdzenie wszystkie etapy dużego porządku i ulepszeń UX (rdzeń, pamięć semantyczna, natywny watcher i powiadomienia, zlokalizowane prompty, rebrand na `niobiumhq`, nowe logo Memory Steps) oraz porządek w `.gitignore`.

Strona internetowa została przeniesiona do osobnego prywatnego repozytorium `niobiumhq/niobiumhq.github.io` (pod adres `https://niobiumhq.github.io/`), zoptymalizowana pod SEO, AI (`robots.txt`, `sitemap.xml`, `llms.txt`, JSON-LD) i wydajność (Lighthouse 100/100/100/100, CLS 0). Nie jest jeszcze opublikowana.

## What is next
Sprawdzić wpisy w `dev`, przetestować aplikację i instalator na czystym Windowsie, a następnie scalić `dev` do `main`. Przy wydaniu 0.1.0 upublicznić oba repozytoria i włączyć GitHub Pages w `niobiumhq/niobiumhq.github.io`.

## Watch out
- Zasady gałęzi i pull requestów są w `AGENTS.md`, zakazy w `niobium/RULES.md`.
- Testy: `powershell -File scripts/check.ps1`. Na tym komputerze czasem zrywa się połączenie i test w przeglądarce trzeba powtórzyć.
- Nowy tekst w aplikacji potrzebuje polskiego, niemieckiego i hiszpańskiego w `ui/src/lib/lang/`.
- Wygląd trzyma się `DESIGN.md`.
- Strona mieszka w osobnym repo `niobiumhq/niobiumhq.github.io` — gdy zmienia się aplikacja lub jej obrazy, zaktualizuj ją tam.
- Strona i repozytorium stają się publiczne dopiero przy wydaniu, za zgodą człowieka.
- `core` robi wszystko z plikami i Gitem, `ui` to to, co widać, `app` to okno wokół.
- `core/src/undo.rs` i `core/src/installer.rs` dotykają cudzych projektów. Zmieniaj je tylko razem z testem.
- Instalacji i odinstalowania na czystym komputerze nikt teraz nie sprawdza. Zrób to przed wydaniem.
- Niemieckiego i hiszpańskiego nie czytał rodzimy użytkownik.
- Raz po dodaniu zadania i odświeżeniu Planu widać je było podwójnie (w pliku jedno). Nie udało się powtórzyć.
