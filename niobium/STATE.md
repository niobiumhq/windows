---
niobium: 1
project: Niobium
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-29
agent: claude-code
next: 20261228-1749-try-installer-on-windows-t4in
---
## Where we are
Wersja 0.1.0 jest wydana jako wczesna wersja próbna: repozytorium, strona `https://niobiumhq.github.io/` i instalator są publiczne od 29 grudnia 2026. Gotowy jest też film na premierę i tekst posta na X.

Aplikacja działa w czterech językach. Jej identyfikator to `io.github.niobiumhq.windows` (dane ze starego `io.github.natekk8.niobium-context` przenoszą się same).

Strona ma osobne repozytorium `niobiumhq/niobiumhq.github.io`.

Film leży poza repozytorium, w `D:\Projects\Niobium-film-v0.1`. W jego folderze `src` jest wszystko, z czego powstał, więc przy następnej wersji można go zrobić od nowa. Najnowszy montaż używa utworu „The Polished Hinge”; prawa do niego trzeba sprawdzić przed publikacją.

## What is next
Obejrzeć film i opublikować post. Przetestować instalator na czystym Windowsie. Poprawić `README.md`, w którym nadal jest napisane, że nie ma jeszcze pliku do pobrania.

## Watch out
- Zasady gałęzi i pull requestów są w `AGENTS.md`, zakazy w `niobium/RULES.md`.
- Testy: `powershell -File scripts/check.ps1`. Na tym komputerze czasem zrywa się połączenie i test w przeglądarce trzeba powtórzyć.
- Nowy tekst w aplikacji potrzebuje polskiego, niemieckiego i hiszpańskiego w `ui/src/lib/lang/`.
- Wygląd trzyma się `DESIGN.md`.
- Strona mieszka w osobnym repo `niobiumhq/niobiumhq.github.io` — gdy zmienia się aplikacja lub jej obrazy, zaktualizuj ją tam.
- Repozytorium jest publiczne, więc wszystko w `niobium/` widzi każdy.
- `core` robi wszystko z plikami i Gitem, `ui` to to, co widać, `app` to okno wokół.
- `core/src/undo.rs` i `core/src/installer.rs` dotykają cudzych projektów. Zmieniaj je tylko razem z testem.
- Instalacji i odinstalowania na czystym komputerze nikt teraz nie sprawdza. Zrób to jak najszybciej, bo instalator jest już publiczny.
- Niemieckiego i hiszpańskiego nie czytał rodzimy użytkownik.
- Raz po dodaniu zadania i odświeżeniu Planu widać je było podwójnie (w pliku jedno). Nie udało się powtórzyć.
