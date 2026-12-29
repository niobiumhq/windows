---
niobium: 1
id: 20261228-2330-false-key-alarm-button-j6pd
created: 2026-12-28T23:07
title: Przycisk „To nie jest prawdziwy klucz” przy alercie
task: 20261228-2325-false-key-alarm-s2rk
agent: claude-code
size: S
type: ui
status: works
proof:
  - niobium/proof/20261228-2330-false-key-alarm-button-j6pd/alarm.png
checked: 2026-12-28T23:31
---
## Co się zmieniło
Alert o haśle w historii ma nowy przycisk „To nie jest prawdziwy klucz”.
Poprawiona jest też litera w lewym górnym rogu, która była przesunięta.

## Jak sprawdzić
1. Otwórz projekt Niobium. Na Starcie widać alert o haśle w core/src/secrets.rs.
2. Kliknij „To nie jest prawdziwy klucz”. Alert znika. Jeśli jest drugi, kliknij jeszcze raz.
3. Zamknij i otwórz aplikację. Te alerty nie wracają.

## Dlaczego
Zmyślone hasła w testach wyglądały jak prawdziwe, a przycisk „Już wymienione” do tego nie pasował.

## Prostymi słowami
Niobium zapamiętuje na tym komputerze, że ten alert już obejrzałeś. Plików ani historii nie zmienia.
