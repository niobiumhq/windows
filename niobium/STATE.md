---
niobium: 1
project: Niobium
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-28
agent: claude-code
next: 20261228-1749-try-installer-on-windows-t4in
---
## Where we are
Aplikacja działa i ma cztery języki. Nic nie zostało jeszcze wydane, wersja to 0.1.0.

Od teraz praca idzie na gałęzi `dev`, testy robimy lokalnie, a do `main` scalasz tylko Ty. GitHub Actions usunięto.

## What is next
Sprawdzić instalator na czystym Windowsie, potem prostsze ekrany konfiguracji i zaufania, a na końcu wydanie (tylko za Twoją zgodą).

## Watch out
- Zasady gałęzi i pull requestów są w `AGENTS.md`, zakazy w `niobium/RULES.md`.
- Testy: `powershell -File scripts/check.ps1`. Na tym komputerze czasem zrywa się połączenie i test w przeglądarce trzeba powtórzyć.
- Nowy tekst w aplikacji potrzebuje polskiego, niemieckiego i hiszpańskiego w `ui/src/lib/lang/`.
- Wygląd trzyma się `DESIGN.md`.
- `core` robi wszystko z plikami i Gitem, `ui` to to, co widać, `app` to okno wokół.
- `core/src/undo.rs` i `core/src/installer.rs` dotykają cudzych projektów. Zmieniaj je tylko razem z testem.
- Instalacji i odinstalowania na czystym komputerze nikt teraz nie sprawdza. Zrób to przed wydaniem.
- Niemieckiego i hiszpańskiego nie czytał rodzimy użytkownik.
- Raz po dodaniu zadania i odświeżeniu Planu widać je było podwójnie (w pliku jedno). Nie udało się powtórzyć.
