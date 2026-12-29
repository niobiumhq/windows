---
niobium: 1
id: 20261229-2137-readme-download-and-film-r2fd
title: Strona projektu pokazuje film i link do pobrania
agent: claude-code
size: S
type: text
status: needs-check
proof:
  - niobium/proof/20261229-2137-readme-download-and-film-r2fd/render.txt
---
## What changed
Na stronie projektu na GitHubie jest odtwarzacz z filmem o wersji 0.1 (bez dźwięku) i link do pobrania instalatora. Zniknęło zdanie, że nie ma jeszcze pliku do pobrania. W instrukcji instalacji poprawiona jest nazwa pliku instalatora.

## How to check
1. Otwórz https://github.com/niobiumhq/windows. Pod opisem jest film, który da się odtworzyć.
2. Kliknij „Download Niobium 0.1.0 for Windows”. Otwiera się strona wydania z instalatorem.
3. Otwórz docs/windows.md. Nazwa pliku to Niobium_0.1.0_x64-setup.exe, tak jak na stronie wydania.

## Why
Wydanie jest już publiczne, a strona mówiła, że nie ma czego pobrać.

## In plain words
Film nie jest plikiem w projekcie. Leży na serwerze GitHuba, a strona tylko go pokazuje.
