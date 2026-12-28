---
niobium: 1
id: 20261228-2225-find-ai-tools-on-computer-f7wd
title: Niobium samo znajduje narzędzia AI na komputerze
task: 20261228-2220-find-ai-tools-t9ka
agent: claude-code
size: M
type: logic
status: works
proof:
  - niobium/proof/20261228-2225-find-ai-tools-on-computer-f7wd/setup.png
checked: 2026-12-28T22:54
---
## Co się zmieniło
Przy konfiguracji nowego projektu Niobium sprawdza, które narzędzia AI masz na komputerze. Te są na górze i włączone.
Aplikacja i wiersz poleceń liczą się jako jedno. Codex i Antigravity mają teraz osobne przełączniki.

## Jak sprawdzić
1. Wybierz folder, w którym nie ma jeszcze Niobium. Otwiera się ekran konfiguracji.
2. Zobacz listę „Narzędzia AI”. Zainstalowane są na górze, z dopiskiem „Zainstalowane”, i włączone.
3. Wyłącz Codex, zostaw Antigravity. Na dole nadal jest plik w .agents/skills.

## Dlaczego
Tak chciały osoby testujące: nie zaznaczać ręcznie tego, co komputer już ma.

## Prostymi słowami
Niobium zagląda tylko, czy pliki programów istnieją. Niczego nie uruchamia i nic nie wysyła.
Narzędzia zainstalowanego w nietypowym miejscu może nie zauważyć; wtedy włączasz je ręcznie.
