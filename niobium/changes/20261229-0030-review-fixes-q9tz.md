---
niobium: 1
id: 20261229-0030-review-fixes-q9tz
created: 2026-12-28T23:13
title: Drobne poprawki z przeglądu
task: 20261229-0025-review-fixes-b5ye
agent: claude-code
size: S
type: logic
status: works
proof:
  - niobium/proof/20261229-0030-review-fixes-q9tz/test.txt
checked: 2026-12-28T23:32
---
## Co się zmieniło
Powiadomienia idą pod nazwą, którą Windows zna. Gdy aplikacja sama usunie gotowe zadania, mówi o tym.
Pytanie na Starcie ma dwie linijki zamiast urwanej jednej.

## Jak sprawdzić
1. W Ustawieniach włącz powiadomienia i poproś agenta o nową zmianę. Gdy się pojawi, Windows pokazuje powiadomienie.
2. Na Starcie zobacz kartę „Zdecyduj”. Długie pytanie zawija się do drugiej linijki.

## Dlaczego
Te błędy znalazł przegląd kodu przez innego agenta.

## Prostymi słowami
Powiadomienia mogły się dotąd w ogóle nie pokazywać. Nikt jeszcze nie widział nowego na ekranie.
