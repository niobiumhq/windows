---
niobium: 1
id: 20261228-2235-project-icon-in-corner-q2nm
created: 2026-12-28T22:28
title: W rogu widać ikonę Twojego projektu
task: 20261228-2230-project-icon-c6rd
agent: claude-code
size: S
type: ui
status: failed
proof:
  - niobium/proof/20261228-2235-project-icon-in-corner-q2nm/corner.png
checked: 2026-12-28T22:54
---
## Co się zmieniło
W lewym górnym rogu zamiast logo Niobium jest ikona otwartego projektu.
Jeśli projekt jej nie ma, widać pierwszą literę jego nazwy.

## Jak sprawdzić
1. Otwórz projekt, który ma ikonę (np. public/favicon.svg albo src-tauri/icons/icon.png). Widać ją w rogu.
2. Otwórz projekt bez ikony. W rogu jest litera.

## Dlaczego
Przy kilku projektach od razu widać, w którym jesteś.

## Prostymi słowami
Niobium szuka pliku z ikoną w zwykłych miejscach projektu. Niczego w nim nie zmienia.
