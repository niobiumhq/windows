---
niobium: 1
id: 20261226-1156-new-look-and-motion-q3zd
title: A new look, and Home where you answer directly
task: 20261226-1100-redesign-look-and-motion-v6ka
agent: claude-code
size: L
type: ui
status: works
proof:
  - niobium/proof/20261226-1156-new-look-and-motion-q3zd/home-light.webp
  - niobium/proof/20261226-1156-new-look-and-motion-q3zd/home-dark.webp
  - niobium/proof/20261226-1156-new-look-and-motion-q3zd/one-change.webp
  - niobium/proof/20261226-1156-new-look-and-motion-q3zd/history.webp
  - niobium/proof/20261226-1156-new-look-and-motion-q3zd/red-lines.webp
  - niobium/proof/20261226-1156-new-look-and-motion-q3zd/tests.txt
checked: 2026-12-26T21:21
---
## What changed
The whole app looks and moves differently. Home has one big card in the middle, and you check, decide or copy the next step right there. The sidebar is gone, and the pages now sit in a bar at the top.

Esc now leaves the "What went wrong?" form while you are typing. Before, it did nothing.

## How to check
1. Open the sample project. The change to check is in the middle, with its screenshot beside the steps.
2. Click the small arrow in the corner of the card. The screenshot grows into a full page. Press Esc and it goes back into the card.
3. Click "Works". The card shrinks into the line below, and a black message at the bottom offers "Take back".
4. Click the card on the left with the question. It moves to the middle. Click "Choose this" on one of the answers.
5. Move the pointer along the line below the card. Every bar is one change, and the ones near the pointer grow.
6. Open Memory and look at Red lines and Thoughts.
7. Make the window small. The bar moves to the bottom and nothing is cut off.

## Why
You asked for a design that feels like iOS and macOS, without decoration that means nothing. Colour now only means something: blue acts, green works, orange waits, red stops.

## In plain words
Only the part you see was rebuilt. The part that reads and writes your files is the same as before.
