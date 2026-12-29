---
niobium: 1
project: Niobium
about: A Windows app that keeps an AI-coded project's memory in plain files and helps a person check, undo and understand the work.
updated: 2026-12-29
agent: antigravity
next: 20261228-1749-check-german-and-spanish-c4de
---
## Where we are
Aplikacja działa w czterech językach (wersja `0.1.0`, publiczny pre-release jest już na GitHubie). Oba repozytoria (`niobiumhq/windows` i `niobiumhq/niobiumhq.github.io`) są publiczne, a strona działa pod adresem `https://niobiumhq.github.io/`.

W `dev` dodano elementy budujące zaufanie przed dalszą promocją:
- workflow `.github/workflows/release.yml` (działa tylko na tagach `v*` i ręcznie, nigdy na PR-ach) z `actions/attest-build-provenance` (SLSA) i miejscem na SignPath Foundation,
- `SECURITY.md` z włączonym prywatnym zgłaszaniem luk na GitHubie,
- zaktualizowane `README.md` i `docs/windows.md` (weryfikacja SHA-256 i `gh attestation verify`, budowanie ze źródeł, linki do strony i `@niobium_hq`, poprawiona nazwa instalatora `Niobium_0.1.0_x64-setup.exe`).

## What is next
1. Wysłać zgłoszenie do SignPath Foundation (`signpath.org/apply`) oraz dodać link do skanu VirusTotal w opisie wydania `v0.1.0`.
2. Rozgrzać konta na Reddicie i Hacker News (kilka dni normalnych komentarzy bez linków), potem opublikować `Show HN` i 1 post z filmem na Reddicie.
3. Zebrać poprawki do niemieckiego i hiszpańskiego tłumaczenia.

## Watch out
- Zasady gałęzi i pull requestów są w `AGENTS.md`, zakazy w `niobium/RULES.md`.
- `.github/workflows/release.yml` nie uruchamia się na PR-ach (zgodnie z `attempts/20261228-2110-checks-on-github-actions-g6ht.md`).
- Ręczne uruchomienie `workflow_dispatch` tylko zapisuje artefakt, nigdy nie publikuje wydania (czerwona linia).
- Testy: `powershell -File scripts/check.ps1`.
- Strona mieszka w osobnym repo `niobiumhq/niobiumhq.github.io`.
- Niemieckiego i hiszpańskiego nie czytał rodzimy użytkownik.
