---
niobium: 1
id: 20261226-0130-wait-for-first-picture-q6zt
title: Pokazywać okno po narysowaniu pierwszej klatki
task: 20261226-0200-build-version-one-t8wn
agent: claude-code
---
## What was tried
Okno zostawało ukryte, aż strona narysuje dwie klatki, żeby uniknąć białego błysku.

## Why it failed
Ukryte okno nie rysuje klatek. Aplikacja zawsze czekała cztery sekundy na awaryjny licznik.

## Try instead
Zgłaszaj gotowość, gdy tylko istnieje pierwszy ekran. Zobacz `ui/src/App.tsx`.
