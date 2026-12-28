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

Pierwsze poprawki po testach z drugą osobą są w `dev` i czekają na Twoje sprawdzenie: szukanie narzędzi AI, ikona projektu, większy obraz na dużych ekranach, odstępy.

## What is next
Sprawdzić te poprawki, najlepiej też na telewizorze. Potem instalator na czystym Windowsie, ekran zaufania i wydanie (tylko za Twoją zgodą).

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
