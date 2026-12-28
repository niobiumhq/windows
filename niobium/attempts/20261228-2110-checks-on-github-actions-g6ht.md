---
niobium: 1
id: 20261228-2110-checks-on-github-actions-g6ht
title: Pełne testy na GitHub Actions
agent: claude-code
---
## What was tried
Każdy pull request budował instalator i testował aplikację na komputerach GitHuba.

## Why it failed
Jeden przebieg zużywał dużą część darmowego limitu i trwał ponad 20 minut. O koszcie agent powiedział dopiero po fakcie.

## Try instead
Testuj lokalnie skryptem `scripts/check.ps1`. Koszt i czas podawaj, zanim coś dodasz.
