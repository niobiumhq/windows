---
project: Niobium
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-28
agent: claude-code
next: 20261228-1749-try-installer-on-windows-t4in
niobium: 1
---
## Where we are
Niobium jest gotowe do etapu produkcyjnego: wygląd, porządki i cztery języki są w `main` i sprawdzone przez Ciebie. Czeka jedna zmiana: agenci piszą w Twoim języku, a pamięć projektu jest po polsku.

Nic nie zostało jeszcze wydane, wersja to nadal 0.1.0. Instalatora, okien na pulpicie, skalowania 150% i Narratora nie sprawdzono. Niemieckiego i hiszpańskiego nie czytał rodzimy użytkownik.

## What is next
Sprawdzić instalator na czystym Windowsie, potem dwie drobne poprawki ekranów, a na końcu wydanie (tylko za Twoją zgodą).

## Watch out
- Pisz wpisy w języku z `niobium/LANGUAGE.md`. Nagłówki sekcji i pola zostają po angielsku.
- Twoje kliknięcia są tylko na tym komputerze, dopóki agent ich nie zacommituje.
- Testy w przeglądarce wymagają najpierw `cargo build --release -p niobium-bridge`. Na tym komputerze czasem zrywa się połączenie i test trzeba powtórzyć.
- Nowy tekst w aplikacji potrzebuje polskiego, niemieckiego i hiszpańskiego w `ui/src/lib/lang/`. `npm test` to sprawdza.
- Wygląd trzyma się `DESIGN.md`.
- `core` robi wszystko z plikami i Gitem, `ui` to to, co widać, `app` to okno wokół.
- Cofanie i konfiguracja dotykają cudzych projektów. `core/src/undo.rs` i `core/src/installer.rs` zmieniaj tylko razem z testem.
- Nic nie idzie prosto na `main`: osobna gałąź, pull request, zielone sprawdzenia (zasady w `AGENTS.md`). Sprawdzenia zużywają minuty Actions.
- Automatycznego wydania nie ma. Trzeba je dodać przed pierwszą wersją.
