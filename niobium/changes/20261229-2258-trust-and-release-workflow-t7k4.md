---
niobium: 1
id: 20261229-2258-trust-and-release-workflow-t7k4
created: 2026-12-29T22:58
title: Bezpieczeństwo, weryfikacja pobrań i automatyczne budowanie wydań
agent: antigravity
size: M
type: setup
status: needs-check
proof:
  - niobium/proof/20261229-2258-trust-and-release-workflow-t7k4/checks.txt
---
## What changed
W repozytorium jest teraz automatyczny workflow GitHub Actions (`.github/workflows/release.yml`), który uruchamia się **tylko przy tagu wersji `v*` lub ręcznie** (nigdy na pull requestach, więc nie marnuje minut). Buduje instalator Windows, liczy `SHA256SUMS.txt` i dołącza kryptograficzny dowód pochodzenia pliku (`actions/attest-build-provenance`). Ma też gotowe miejsce na podpięcie darmowego podpisu cyfrowego SignPath Foundation po akceptacji.

Dodany został plik `SECURITY.md` (i włączone prywatne zgłaszanie luk na GitHubie), a `README.md` i `docs/windows.md` zostały uzupełnione o sekcję bezpieczeństwa, komendy weryfikacji (`Get-FileHash`, `gh attestation verify`), instrukcję kompilacji ze źródeł, link do strony i `@niobium_hq` oraz poprawioną nazwę pliku instalatora (`Niobium_0.1.0_x64-setup.exe`).

## How to check
1. Otwórz zakładkę **Security** w repozytorium `niobiumhq/windows` na GitHubie — widać politykę `SECURITY.md` oraz prywatne zgłaszanie luk.
2. Otwórz `README.md` — pod nagłówkiem są linki do strony, wydania `v0.1.0` i `@niobium_hq`, a niżej sekcje „Security and verification” i „Build from source”.
3. W zakładce **Actions** widać workflow „Release Windows Installer” (nie uruchamia się na zwykłych PR-ach).

## Why
Programiści nie ufają niepodpisanym plikom `.exe` z nowego repozytorium. Pełny kod, dowód pochodzenia z GitHub Actions, poprawne sumy kontrolne i jasna polityka bezpieczeństwa zmniejszają tę barierę.

## In plain words
Każdy może teraz łatwo sprawdzić, skąd pochodzi instalator i samemu go zbudować, a kolejne wersje będą miały kryptograficzny certyfikat z GitHuba.
