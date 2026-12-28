---
niobium: 1
id: 20261229-0030-fix-core-ux-bugs-r7k2
created: 2026-12-29T00:30
title: Poprawki kosza zadań, naprawy instrukcji, zrzutów, Przeglądu i konfiguracji
task: 20261228-1749-setup-and-trust-screens-s4tr
agent: antigravity
size: L
type: logic
status: needs-check
proof:
  - niobium/proof/20261229-0030-fix-core-ux-bugs-r7k2/test.txt
---
## What changed
- Automatycznie usuwane stare zadania trafiają teraz do „Ostatnio usuniętych” w Ustawieniach, więc można je stamtąd przywrócić.
- Naprawa instrukcji w Ustawieniach pamięta wybrane narzędzia AI, pozwala dodać Cursor, Copilot i Gemini oraz nigdy nie zatwierdza po cichu zmienionych czerwonych linii.
- Wklejenie zrzutu ekranu przez Ctrl+V w formularzu „Co poszło nie tak?” zapisuje go tylko raz, dodanie dowodu można cofnąć, a duże PNG z przezroczystością nie dostają czarnego tła.
- W Przeglądzie (Check in) powód błędu trafia do podsumowania, przy decyzjach można wpisać własną odpowiedź i powód, a cofnięte kliknięcia znikają z podsumowania.
- Na Planie klawisz Delete pyta tam, gdzie trzeba, ukończone zadania pokazują czas zakończenia, a przeciąganie nie duplikuje wierszy.
- Na ekranie konfiguracji niewykryte narzędzia są zwinięte, komunikat o prywatności wskazuje właściwe miejsce, a ekran zaufania cudzego projektu ma krótkie podsumowanie nad plikami.
- Odhaczone kroki sprawdzania zostają zapamiętane po zmianie ekranu.

## How to check
1. Otwórz dowolną zmianę, kliknij „Nie działa” i wklej zrzut przez Ctrl+V. Zrzut pojawi się raz i można go cofnąć po dodaniu.
2. W Ustawieniach kliknij „Napraw lub zaktualizuj” przy instrukcjach agentów. Widać przełączniki wszystkich narzędzi AI.
3. Na ekranie konfiguracji nowego projektu sprawdź zwijanie niewykrytych narzędzi i napis o opcjach historii.

## Why
Te błędy powodowały rozjazd między tym, co aplikacja obiecywała w komunikatach, a tym, co robiła na dysku.

## In plain words
Naprawiliśmy zestaw drobnych, ale dokuczliwych pomyłek w codziennej pracy: kosz naprawdę pozwala przywracać stare zadania, zrzuty nie dublują się przy wklejaniu, a naprawa ustawień nie akceptuje cudzych zmian w zasadach.
