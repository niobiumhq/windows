---
niobium: 1
id: 20261226-0130-wait-for-first-picture-q6zt
title: Show the window after the first drawn frame
task: 20261226-0200-build-version-one-t8wn
agent: claude-code
---
## What was tried
The window stayed hidden until the page had drawn two frames, to avoid a white flash.

## Why it failed
A hidden window draws no frames. The app always waited four seconds for its emergency timer.

## Try instead
Report "ready" as soon as the first screen exists. See `ui/src/App.tsx`.
