# Niobium Context: plan for the v1 preview

26 December 2026 · This was the plan before the first line of code. The app has moved on: see CHANGELOG.md and docs/.

All 15 features in the brief are in this plan. Nothing is dropped or postponed.

## 1. What I need from you

| # | Question | My recommendation |
| --- | --- | --- |
| 1 | **Keep the name?** [Niobium](https://niobium.co) is an encryption company with open-source developer tools, including [niobium-skills](https://github.com/NiobiumInc/niobium-skills), a set of agent skills for Claude Code and Codex. Ours would be another "niobium" skill for the same agents. | Choose a new name before the first public release. One idea is **Whybook**, the book of why your code is the way it is. npm and crates.io are free and one web search found no product with that name, but a PyPI package uses it. I have not done a trademark search for any name. If you prefer to decide later, I build as "Niobium Context" with the name in one constant. The folder and skill names must be final before release. |
| 2 | **When does the repo go public?** It is private now. The Windows 11 (Arm) test machines GitHub offers free need a public repo, and Windows builds in a private repo use your Actions allowance. | Public from milestone 1. If you want it private until release, CI runs less often and I tell you before anything could cost money. |
| 3 | **OK with three changes to the brief's examples?** Roadmap as one file per task (section 4), undo that protects history (section 5), and a personal confirmation record (section 6). | Yes to all three. Each one fixes a problem I found while planning. |

"OK, go with your recommendations" is a complete answer.

## 2. What I checked

| Topic | Result | Source quality |
| --- | --- | --- |
| Claude Code skills | `.claude/skills/<name>/SKILL.md`. The docs do not list `.agents/skills`. | Official docs |
| Claude Code instructions | Reads `AGENTS.md` only when there is no `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` in the working folder or above it. Needs version 2.1.277 or later. | Official docs |
| Codex skills | `.agents/skills/<name>/SKILL.md`, with `name` and `description` required. | Secondary sources. The official site is blocked in my environment. |
| Codex instructions | `AGENTS.md`, as your brief says. Size limits not confirmed. | Your brief only |
| Antigravity | `.agents/skills/<name>/SKILL.md`. `AGENTS.md` and `GEMINI.md` are always active. | Search extracts of official pages. Precedence between the two files is not confirmed. |
| Tauri 2.13 | Mica is supported on Windows 11 and needs a transparent window. The default installer needs no administrator rights. | Official config schema |
| Undo | Tested on a scratch repo, see section 5. | My own test |

I will read the blocked Codex, Antigravity and Tauri pages before milestone 2 if you allow `developers.openai.com`, `antigravity.google` and `v2.tauri.app` in the environment's network settings. Otherwise the real-agent test in milestone 7 has to settle them.

**One trap this uncovered:** if a project has only `AGENTS.md` and our installer creates a `CLAUDE.md`, Claude Code stops reading the user's `AGENTS.md`. So the installer never creates `CLAUDE.md`. It adds our block to one that exists, and skips even that if the file already imports `@AGENTS.md`.

## 3. Architecture

```text
┌──────────────── Windows app (Tauri 2) ───────────────┐
│  UI: React, TypeScript, Motion, our own CSS          │
│      │ a small set of typed commands                 │
│  Shell: windows, Mica, dialogs, file watching        │
│      │                                               │
│  Core: plain Rust library, no UI, testable anywhere  │
│   files · git · undo · secrets · installer · trust   │
│   passport · planner · film data                     │
└──────┬───────────────────────────────────────────────┘
       │ reads and writes
  your-project/niobium/  +  git   ◄── agents, app closed
```

- **Tauri 2** gives a small installer, native Mica and a Rust core for the risky work: git, file writing and secret scanning.
- **The UI has no direct file, shell or network access.** It can only call the core's commands, such as "undo change X".
- **Git is built into the app** (libgit2), so check, undo and history work without Git installed. Agents still need Git to commit. If it is missing, onboarding says so and links to the free download.
- **No database.** The app reads the files into memory and refreshes when they change. A cache may speed up start-up and can be deleted safely.
- **Development bridge:** the same UI runs in a browser against the real core, for automated tests on Linux. It is not in release builds.

```text
core/        Rust library and tests
app/         Tauri shell and installer settings
ui/          React app
skill/       the agent skill and instruction block
fixtures/    sample projects, broken files, 1,000-entry project
docs/        user guide, schema, Windows warning, design notes
```

## 4. File schema

```text
niobium/
  STATE.md       one page: where we are, what is next
  RULES.md       red lines, human only
  roadmap/       one file per task
  inbox/         one file per note
  decisions/     one file per decision, open or decided
  changes/       one file per change
  attempts/      the idea graveyard
  proof/<id>/    screenshots and test output
  README.md      explains the folder to someone who finds it
```

**Change from the brief: `ROADMAP.md` becomes `roadmap/`.** Two agents editing one file lose each other's work, and the brief forbids that. The app shows it as one roadmap. `STATE.md` stays a single file because it is only a summary: the entries are the truth, so a lost edit can be rebuilt.

**IDs** are `YYYYMMDD-HHMM-slug-xxxx`. The four random characters stop two agents from colliding in the same minute.

**A change entry**

```markdown
---
niobium: 1
id: 20261226-1430-google-login-k7f2
title: Sign in with Google
task: 20261226-0900-sign-in-p3xa
agent: claude-code
size: M
type: logic
status: needs-check
proof:
  - proof/20261226-1430-google-login-k7f2/signed-in.png
---
## What changed
## How to check
## Why
## In plain words
```

| Entry | Status values | Extra fields |
| --- | --- | --- |
| Change | `needs-check`, `works`, `failed`, `undone` | task, proof |
| Task | `todo`, `doing`, `needs-check`, `done` | size, type, order, claimed by |
| Decision | `open`, `decided`, `replaced` | options with pros and cons, files it shaped |
| Attempt | none | what was tried, why it failed, what to try instead |
| Inbox note | `new`, `seen`, `handled` | the change that answered it |

**Reading is forgiving, writing is careful.** Unknown fields survive. A broken file appears as "I couldn't read this one" with its raw text, and never hides the rest. The app writes to a temporary file and swaps it in, and stops if someone changed the original meanwhile.

## 5. Undo

The brief suggests `git revert`. I tested it on a small project where every commit updates `STATE.md` and adds a change entry, as our skill asks:

| Test | Result |
| --- | --- |
| Plain revert of an older change | Conflict in `STATE.md`, even though the code had none |
| Plain revert of the latest change | It works, but **deletes the change entry**, so the history of what happened is gone |
| Our version of an older change | Code undone, all entries kept, one new commit |
| Our version with a real code conflict | Stops, nothing touched |

Our version does the same calculation as `git revert`, but in memory and leaving `niobium/` as it is. It then:

1. Shows a preview: "3 files go back to how they were before Google sign-in."
2. Stops with a plain explanation if there is unsaved work or an overlapping change.
3. Creates **one new commit**, even when the change took several commits. It never rewrites history.
4. Marks the entry "Undone" and offers **Bring it back**.

Projects with Git LFS, submodules or merge commits need extra care. Where I can't prove undo is safe, the button explains why it is off.

## 6. Trust and safety

| Risk | What the app does |
| --- | --- |
| An agent marks its own work as done | Files can be edited by anyone, so a file alone can't prove a human clicked. The app keeps a private record of **your** clicks. Any other "works" shows as "Claimed, not confirmed by you". |
| An agent edits the red lines | The same record. You see "Rules changed outside the app" with the difference, and choose Keep or Restore. |
| A cloned project contains hostile rules or skills | Shown as inactive text until you approve. Start prompts and passports are off until then. The app can't stop an agent you open in that folder yourself, and it says so. |
| Secrets in entries | Scanned before every app commit and before passport or film export. A find blocks the action and shows where. |
| Secrets committed by an agent while the app is closed | The skill forbids it. The app finds it on next open and tells you to replace the key. An optional check that blocks such commits is offered in onboarding, off by default. |
| Secrets inside screenshots | Text in images can't be scanned reliably, so images are always previewed before export. |
| Agents skip the skill | A quiet banner lists commits with no entry and offers a prompt that asks the agent to fill them in. |
| Parallel agents | One file per entry, tasks show who claimed them, and app commits contain only Niobium's own files. Tested: work an agent had staged stayed untouched. |
| Files with hidden scripts or remote images | Entry text is cleaned, remote content never loads, and nothing from a project is executed. |

**Installer:** shows each file and line, with a switch for each part. It backs up every file it changes, keeps line endings, and removes only what is between its markers. If you edited inside the markers, it asks. It warns that a public repo makes `niobium/` public.

**Deleting Niobium data:** you type the project name, a backup is made first, and code is never touched. The app explains that old versions remain in the project's history.

No telemetry, no account. The only network use is Git fetching the project's newest version, which can be switched off in Settings. Updates of the app are a link to the releases page.

## 7. The skill

Short, because agents skip long ones. It includes ready-to-copy templates and plain-language examples.

- **Start:** read `STATE.md`, `RULES.md`, new notes, and attempts related to the task. Say in three sentences where we are and what comes next.
- **"continue" is enough:** with no other instruction, take the task `STATE.md` names. If something is waiting for the human's check, say so first.
- **Work:** one task at a time. Record a decision when a real alternative was rejected, and record an attempt as soon as it fails.
- **Stop at red lines:** explain and ask, never work around them.
- **Finish:** write the change with steps a beginner can follow, honest proof and plain words. Update state and task. Commit with `Niobium-ID:`.
- **Never:** mark anything done, edit `RULES.md`, invent proof or store secrets.

"No proof, because…" is allowed. A false proof is worse than none.

## 8. Design and motion

Apple's calm and physical feel, on a Windows-native base. No Apple fonts, icons or artwork, because their licences don't allow it: **Inter** for text, an open-source icon set, and Windows Mica behind the content.

### Look

- **One question per screen.** Home asks "Where did we leave off?" and answers with three cards.
- **Three layers:** Mica window, translucent sidebar and toolbar, solid cards. Text never sits on glass without a solid enough backing to read.
- **Continuous corners** in the iOS style: 22 px cards, 14 px panels, 10 px buttons, always nested evenly.
- **Large titles** that shrink into the toolbar as you scroll, as in iOS.
- **Colour means something:** blue acts, green works, orange waits, red stops. Always paired with a word or an icon. Everything else is neutral.
- Light and dark themes are designed separately, not inverted.

### Motion

Springs, not fixed curves, so a movement can be interrupted and turned around at any point.

| Moment | What moves | Feel |
| --- | --- | --- |
| Press | Button and card sink to 97% | 120 ms, no bounce |
| Open a card | The card itself grows into the detail. Home steps back and dims. | 340 ms, slight bounce |
| Close | Shrinks back to where it came from. Can be caught halfway. | 300 ms |
| **Works** | The tick draws itself, the card folds into a pill and glides into the timeline, and the next card slides up | 320 ms per step, overlapping |
| **Doesn't work** | The card tilts slightly and opens "What went wrong?". The task then visibly returns to the roadmap. | 280 ms |
| Undo | The timeline entry rolls back like a tape and turns grey | 320 ms |
| Switch section | The selection pill slides, content cross-fades with a small shift | 220 ms |
| New entry from an agent | Existing items make room, then it fades in | 300 ms |

- Only position, scale and opacity animate, aiming for 60 fps on an ordinary laptop.
- **Reduced motion** follows Windows or our own setting, and turns every movement into a short fade.
- Motion never delays you. The click counts immediately and the animation follows.

### Screens

| Screen | Features from the brief |
| --- | --- |
| Welcome | Onboarding installer |
| Home | Check, Decide and Next step cards, Copy start prompt, Thought inbox |
| Check detail | Check it, Proof, Explain me, Undo change |
| Timeline | History, Undo change, Explain me |
| Roadmap | Done, in progress and ahead, Model planner |
| Memory | Decisions, Idea graveyard, Red lines |
| Files | Why is it like this? |
| Share | Project passport, Build film |
| Settings | Theme, motion, planner profiles, uninstall, delete data |

**Build film** is drawn from the timeline: tasks grow as a living structure, failed ideas fade, decisions become turning points. It exports as a video file, MP4 where Windows supports it and WebM otherwise. You choose which titles appear.

**Model planner** uses profiles you edit, such as "Claude Code, good for: large logic tasks". It explains each suggestion in one sentence. It has no built-in ranking or quota meters. Profiles stay on your computer, since your subscriptions are not the project's business.

**Keyboard:** everything is reachable, with visible focus. `Ctrl+K` finds anything, `W` and `D` answer a check.

## 9. My additions

These add to the v1 list and replace nothing. Tell me if you don't want one.

1. **Tested, then changed.** If later work touches files behind something you marked "Works", the app suggests a quick re-check. This catches the classic AI problem of fixing one thing and breaking another.
2. **Red line tripwire.** A rule can name files, such as `src/login/`. The app flags any commit that crosses it, even if the agent didn't mention it.
3. **While you were away.** Three sentences on what happened since you last looked, built from the entries without AI.
4. **Quick thought.** An optional global shortcut opens a small box over any window, so "this screen is ugly" takes two seconds.
5. ~~Try the sample project.~~ Dropped: the app starts with your own folder.

## 10. Milestones

Each one ends runnable and tested, and is pushed.

| # | Result | Done when |
| --- | --- | --- |
| 1 | **Foundation and look.** App shell, design system, motion, Home on sample data, Windows build in CI. You get screenshots and a test build. | You can feel the Works animation in the real app |
| 2 | **Files and skill.** Schema, parser, skill, installer with preview, backup and removal. This repo starts using it. | Install and uninstall leave files byte-for-byte identical in tests |
| 3 | **The loop.** Check, Decide, Next step, proof, inbox, start prompt, roadmap, timeline, graveyard | A full round works: agent, check, failure, back to the roadmap |
| 4 | **Git safety.** Undo, bring back, missing-entry warning, secret scan, trust record, red lines | Undo tests pass, including conflicts and unsaved work |
| 5 | **Understanding.** Explain me, Why is it like this?, passport, model planner, search | Each works on a real project, not only samples |
| 6 | **Build film and polish.** Film, themes, reduced motion, keyboard, screen reader pass | Home loads in under 1 second with 1,000 entries on the CI machine |
| 7 | **Release.** README with demo, guides, changelog, licence, installer | The definition of done in the brief, point by point |

**Tests:** Rust tests for the parser, installer, undo and secrets, including deliberately broken files. Browser tests for every screen and theme. An install, launch and uninstall test on Windows in CI.

**What I can't do alone**

- **Hand-off between real agents.** You type "continue" in Antigravity or Codex on your computer. I prepare the project and a checklist.
- **Clean Windows 11.** CI gets close. A final look at Mica and motion on your PC is worth ten minutes.
- **Publishing.** I prepare the release and ask you before it goes public.

## 11. Main risks

| Risk | Plan |
| --- | --- |
| Agents ignore the skill | Short skill, instruction block in the project, missing-entry warning. Tested with real agents, not assumed. |
| Agent paths change | Paths live in one table with a "last verified" date |
| Windows warns about an unknown publisher | Free builds are unsigned. The README shows what the warning looks like and publishes checksums. I would ask before applying to any signing programme. |
| Mica missing on Windows 10 or in battery saver | A solid background that looks intentional |
| Screenshots make the repo large | Resized when attached in the app, with a warning above 2 MB |
| Video export differs between PCs | Tested on Windows in CI, with WebM as the fallback |
| Beautiful but slow | Speed checks run in CI from milestone 1 |
