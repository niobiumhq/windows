---
niobium: 1
id: 20261229-0010-answers-survive-agents-w4hn
created: 2026-12-28T23:11
title: Twoje odpowiedzi wracają, gdy agent je cofnie
task: 20261229-0005-answers-survive-agents-p7dc
agent: claude-code
size: M
type: logic
status: works
proof:
  - niobium/proof/20261229-0010-answers-survive-agents-w4hn/test.txt
checked: 2026-12-28T23:31
---
## Co się zmieniło
Aplikacja pamięta, co odpowiedziałeś. Gdy plik wróci do stanu sprzed odpowiedzi, wpisuje ją z powrotem i o tym mówi.
Po każdej odpowiedzi kopia folderu niobium trafia na osobną gałąź niobium-memory.

## Jak sprawdzić
1. Odpowiedz w „Sprawdź”, że coś działa.
2. Poproś agenta o cofnięcie niezapisanych zmian w folderze niobium (np. git stash).
3. Wróć do aplikacji. Widać komunikat, że odpowiedź została przywrócona.

## Dlaczego
Odpowiedzi znikały, gdy agent pracował w tym samym folderze.

## Prostymi słowami
Folder zostaje tam, gdzie był. Przeniesienie go na gałąź okazało się niebezpieczne: stara gałąź potrafiła po cichu nadpisać notatki.
Zmian, które agent zrobił celowo, aplikacja nie cofa.
