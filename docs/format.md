# The `niobium/` folder

Everything is plain Markdown. It works without the app, in any editor, and any agent can read it.

```
niobium/
  STATE.md        where the project is, for whoever comes next
  RULES.md        red lines. Only the human changes them.
  README.md       explains the folder to people who find it
  changes/        what was built
  decisions/      what was chosen, and why
  attempts/       what didn't work
  roadmap/        what comes next
  inbox/          thoughts from the human
  proof/          screenshots and test output, in one folder per change
```

Each entry is its own file, so agents that work at the same time don't overwrite each other. The file name is the entry's ID: date, time, a few words and four random characters, such as `20261226-0027-week-view-v7ro.md`.

## An entry

```markdown
---
niobium: 1
id: 20261226-0027-week-view-v7ro
title: See your whole week at a glance
task: 20261225-0900-week-row-p3qd
agent: claude-code
size: M
type: ui
status: needs-check
proof:
  - niobium/proof/20261226-0027-week-view-v7ro/week.png
---

## What changed
A row above your plants shows the last seven days.

## How to check
1. Open the app. You see seven boxes.
2. Click a plant. Today's number goes up by one.

## Why
One missed day looks small when you see the whole week.

## In plain words
The app already remembers which days you kept each habit. This only counts them in a new way.
```

| Kind | Status | Sections |
|---|---|---|
| Change | `needs-check`, `works`, `failed`, `undone` | What changed, How to check, Why, In plain words |
| Decision | `open`, `decided`, `replaced` | Why it matters, Options (one `###` each, with `Good:` and `Bad:`), Recommendation, Why this one |
| Attempt | | What was tried, Why it failed, Try instead |
| Task | `todo`, `doing`, `needs-check`, `done` | Done when. `order` decides what comes first. |
| Thought | `new`, `seen`, `handled` | |

The app reads forgivingly: a missing field, a different spelling or an unknown section never hides an entry. When it changes a file, it changes only the lines it has to and keeps everything else, byte for byte.

## How Git knows

Agents end a commit message with the ID of the entry, which connects code to its explanation:

```
Show the last seven days

Niobium-ID: 20261226-0027-week-view-v7ro
```

The app adds `Niobium-Undo:` and `Niobium-Redo:` when it undoes a change or brings it back, and `Niobium-App:` to its own small commits.

## What is kept outside the project

What a person has tested, approved and dismissed is recorded on their own computer, in `%APPDATA%\io.github.niobiumhq.windows`, along with an append-only event journal (`projects/<hash>.events.jsonl`, mirrored to a hidden Git ref `refs/niobium/journal` that stays out of `git branch`). That is how the app can tell your click from a file that only says “works” and restore lost answers without overwriting an agent's newer notes.
