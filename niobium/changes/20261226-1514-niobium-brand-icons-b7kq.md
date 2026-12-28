---
niobium: 1
id: 20261226-1514-niobium-brand-icons-b7kq
title: Replace app icons and add Niobium vector logos
agent: antigravity
size: S
type: ui
status: works
proof:
  - niobium/proof/20261226-1514-niobium-brand-icons-b7kq/icon-preview.png
checked: 2026-12-26T21:24
---
## What changed
The app now uses the new **Niobium (Nb 41)** anodized three-plate `N` mark everywhere an app icon or logo is needed:
- Updated all desktop icon files in `app/icons/` (`16x16.png` to `source.png` at 1024px, multi-size `icon.ico`, rebuilt `icon.icns`, `icon.svg`, and transparent `mark-3d.png`).
- Updated `ui/public/icon.svg` (used in Settings and the window/browser tab) to match the exact squircle shape and anodized steel-to-cobalt-to-cyan look.
- Added lightweight vector logos, tray icons (`16px` and `24px`), horizontal lockup (outlined SVG paths), and the text-mode CLI/TUI mark under `ui/public/brand/`.

No heavy 4K marketing renders, videos, or 3D source files were added to keep the repository light.

## How to check
1. Open the preview sheet `niobium/proof/20261226-1514-niobium-brand-icons-b7kq/icon-preview.png` and confirm the icon silhouette, crisp slots at small sizes (`16px`–`64px`), and lockup look right.
2. Open `README.md` on this branch or start the app and open Settings to see the new squircle icon in place of the old rainbow icon.
3. Build or open the app window on Windows/macOS to confirm the taskbar, installer, and shortcut icon display cleanly.

## Why
The previous icon was a temporary rainbow `N` placeholder. The new metallic anodized `N` matches the Niobium brand identity (refractory metal with thin-film cobalt/cyan oxide edges) and stays readable down to `16×16` pixels.

## In plain words
The app has its real icon and logo set now, ready to use in the window, taskbar, installer, browser tab, system tray, and command line.
