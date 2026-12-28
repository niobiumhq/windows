---
niobium: 1
id: 20261226-1511-notify-when-agent-finishes-w6cb
title: Czy Niobium ma dawać znać, gdy agent skończy lub o coś zapyta?
agent: antigravity
status: decided
built: yes
files:
  - app/src/main.rs
  - ui/src/lib/store.ts
  - ui/src/screens/Settings.tsx
choice: Spokojne powiadomienie Windows, gdy coś czeka
decided_by: human
decided: 2026-12-26
---
## Why it matters
Długie zadania lecą w tle, a o nowej pracy wiesz dopiero, gdy zajrzysz.

## Options
### Spokojne powiadomienie Windows, gdy coś czeka
Good: możesz zająć się czym innym i dostać jedno ciche przypomnienie.
Bad: działa tylko przy włączonym Niobium i potrzebuje wyłącznika.
### Tylko sygnał w aplikacji
Good: żadnych wyskakujących okienek.
Bad: i tak trzeba zaglądać do okna.
### Cisza jak teraz
Good: nic nie przeszkadza.
Bad: skończona praca może długo czekać.

## Recommendation
Najpierw sygnał w aplikacji, a powiadomienie jako opcja w Ustawieniach.

## In plain words
Niobium może delikatnie dać znać, że agent skończył.
