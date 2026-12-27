---
niobium: 1
id: 20261227-1430-safe-visible-sync-r2mk
title: "Synchronizacja z GitHubem: bezpieczna i widoczna"
size: M
type: logic
status: needs-check
order: 20
agent: claude
---
Z przeglądu z 27 grudnia. Nic nie zmieniaj w kodzie, dopóki człowiek nie przejrzy tego zadania i się nie zgodzi.

Synchronizacja to podstawowa funkcja apki. Dziś działa źle:
- przy konflikcie może zostawić kod w połowie scalony i nic nie mówi,
- nie ma limitu czasu i może wisieć na pytaniu o hasło,
- błędy automatycznej synchronizacji są ukrywane,
- przycisk Sync na Home pokazuje się tylko, gdy masz coś do wysłania, więc nie ma jak ręcznie pobrać zmian z drugiego komputera,
- gałąź bez połączenia z GitHubem wygląda jak zsynchronizowana,
- ustawienie mówi o notatkach, a wysyłana jest cała gałąź,
- ekran startowy projektu pisze o historii „tylko na tym komputerze”.

To rozwiązuje znalezisko F1, którego etapy 0-2 nie naprawiają. Sposób działania zależy od karty o synchronizacji.

## Done when
- Konflikt nigdy nie zostawia plików w połowie scalonych, a apka mówi prostymi słowami, co zrobić.
- Synchronizacja ma limit czasu i nigdy nie czeka po cichu na hasło.
- Widać: kiedy ostatnio się udała, ile czeka do wysłania i do pobrania, oraz błąd, jeśli był.
- Da się pobrać zmiany ręcznie, także gdy nie ma nic do wysłania.
- Teksty w apce i README mówią dokładnie, co jest wysyłane.
