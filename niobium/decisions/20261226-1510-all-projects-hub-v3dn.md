---
niobium: 1
id: 20261226-1510-all-projects-hub-v3dn
title: Czy ekran startowy ma pokazywać, co czeka we wszystkich projektach?
agent: antigravity
status: decided
built: yes
files:
  - core/src/api.rs
  - ui/src/screens/Setup.tsx
  - ui/src/App.tsx
choice: Zostaw prostą listę
decided_by: human
decided: 2026-12-26
---
## Why it matters
Przy kilku projektach trzeba otwierać każdy, żeby zobaczyć, czy coś czeka.

## Options
### Liczniki na każdym projekcie
Good: jedno spojrzenie mówi, gdzie coś czeka.
Bad: start czyta kilka folderów naraz, a niezaufane projekty nic nie mogą pokazać.
### Zostaw prostą listę
Good: najszybszy start i najspokojniejszy ekran.
Bad: trzeba wejść w projekt, żeby zobaczyć, czy agent skończył.

## Recommendation
Liczniki na każdym projekcie.

## In plain words
Czy lista projektów ma pokazywać, ile rzeczy w nich czeka.
