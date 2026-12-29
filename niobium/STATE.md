---
niobium: 1
project: Niobium
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-29
agent: claude-code
next: 20261228-1749-try-installer-on-windows-t4in
---
## Where we are
Aplikacja działa w czterech językach (wersja 0.1.0, przed pierwszym wydaniem). Identyfikator aplikacji został zmieniony na `io.github.niobiumhq.windows` (z automatyczną migracją danych z `io.github.natekk8.niobium-context`), a organizacja na `niobiumhq`.

W `dev` czekają na Twoje sprawdzenie wszystkie pięć etapów dużego porządku i ulepszeń UX:
1. Naprawy błędów rdzenia i UX (`prune_done` z odzyskiwaniem, PNG alfa w zrzutach, bezpieczne naprawianie instrukcji, podwójne wklejanie, CheckIn, Plan, Ustawienia).
2. Nowa pamięć semantyczna (`events.jsonl` + ukryty ref Git `refs/niobium/journal` zamiast gałęzi `niobium-memory`).
3. Natywny watcher plików w Rust z powiadomieniami działającymi także w zasobniku, język menu zasobnika od startu oraz ciche sprawdzanie aktualizacji (`check_updates`) bez automatycznego scalania.
4. Odchudzone i zlokalizowane prompty (EN/PL/DE/ES) oraz natychmiastowy pasek kopiowania promptu po kliknięciu „Nie działa”.
5. Rebrand na `niobiumhq`, usunięcie AI-slop i zbędnych animacji (natychmiastowe `Ctrl+K` i przełączanie zakładek), suwak porównania zrzutów przed/po oraz przełącznik projektów w Szybkiej myśli.

Aplikacja ma nowe logo (Memory Steps), sprawdzone.

Strona internetowa jest gotowa w folderze `site/` i czeka na sprawdzenie. Nie jest opublikowana.

## What is next
Sprawdzić wpisy w `dev`, przetestować aplikację i instalator na czystym Windowsie, a następnie scalić `dev` do `main`. Przy wydaniu włączyć stronę.

## Watch out
- Zasady gałęzi i pull requestów są w `AGENTS.md`, zakazy w `niobium/RULES.md`.
- Testy: `powershell -File scripts/check.ps1`. Na tym komputerze czasem zrywa się połączenie i test w przeglądarce trzeba powtórzyć.
- Nowy tekst w aplikacji potrzebuje polskiego, niemieckiego i hiszpańskiego w `ui/src/lib/lang/`.
- Wygląd trzyma się `DESIGN.md`.
- Strona pokazuje zdjęcia aplikacji i obiecuje, co ona robi. Gdy aplikacja się zmienia, sprawdź też `site/`.
- Strona i repozytorium stają się publiczne dopiero przy wydaniu, za zgodą człowieka.
- `core` robi wszystko z plikami i Gitem, `ui` to to, co widać, `app` to okno wokół.
- `core/src/undo.rs` i `core/src/installer.rs` dotykają cudzych projektów. Zmieniaj je tylko razem z testem.
- Instalacji i odinstalowania na czystym komputerze nikt teraz nie sprawdza. Zrób to przed wydaniem.
- Niemieckiego i hiszpańskiego nie czytał rodzimy użytkownik.
- Raz po dodaniu zadania i odświeżeniu Planu widać je było podwójnie (w pliku jedno). Nie udało się powtórzyć.
