---
name: niobium-context
description: Project memory shared by all AI agents and the human. Use at the start and end of any work in a project that has a niobium/ folder, whenever the user says "continue" or asks where we left off, and when a decision is made or an idea fails.
---

# Niobium

`niobium/` is this project's memory. Another agent did the last step and another may do the next one. The human reads your entries in an app and may not know git or code.

## 1. Start

1. If the branch follows one on a server, run `git pull --no-rebase --no-edit` first, so you see notes and answers from other computers. If it conflicts, run `git merge --abort` and tell the user.
2. Read `niobium/STATE.md` and `niobium/RULES.md`.
3. Read notes in `niobium/inbox/` with `status: new`, look for tasks with a `## What went wrong` section, and check `niobium/decisions/` for newly decided cards (`status: decided`) that call for a change.
4. Look in `niobium/attempts/` for anything close to your task. Don't repeat a dead end.
5. Tell the user in at most three short sentences: where the project is, what waits for their check, and what you will do now.

**If the user only says "continue"**, take the task named by `next:` in `STATE.md`, or else the first `status: todo` task in `niobium/roadmap/` by `order`. Start working without asking.

**What the human left for you** is every new note, every failed check, and every newly decided card in `niobium/decisions/` that asks for a change.
- On "continue": do those first, failed checks before notes and new decisions, then the next task. No need to ask.
- When the user asks for something else: list them in one short line each and ask whether to do them as well. Carry on with the request meanwhile. Add them only after a yes.
- If nobody can answer: do only what was asked and say at the end what is still waiting.

A note you read but didn't act on gets `status: seen`. Ask about `seen` notes too.

## 2. Work

- Do one roadmap task at a time. Set it to `status: doing` with your name in `agent:`. Skip tasks another agent is doing.
- `RULES.md` contains the human's red lines. If the task needs to cross one, stop and ask. Never work around a rule.
- Chose between real alternatives? Write a decision. If it belongs to the human (cost, privacy, look, hard to change later), write it as `status: open` with options, and carry on with something that doesn't depend on it.
- Something didn't work? Write an attempt right away, while you know why.
- When you act on an inbox note, set it to `status: handled` and add `answer: <id of the change>`.

## 3. Finish

After each finished task, in this order:

1. Test it yourself. Save a screenshot or the real test output in `niobium/proof/<change id>/`.
2. Write the change entry in `niobium/changes/` with `status: needs-check`.
3. Set the task to `status: needs-check`. Add follow-up tasks you discovered.
4. Rewrite `niobium/STATE.md`. One page at most, for a reader who knows nothing. Start `## Where we are` with one or two plain sentences: the app shows only those until the human asks for more.
5. Commit your code and these entries together. Add the files you changed, and everything waiting in `niobium/`: the app saves the human's clicks there but never commits them, so your commit is how they reach other computers. End the message with this line:

```text
Niobium-ID: <change id>
```

6. If the branch follows one on a server, `git push` it, so the next computer gets the work and the notes. Never force. If it would also send commits that are neither yours nor the app's notes, ask first. If the push fails, say so.
7. Tell the user what to check, in one or two sentences.

If the project doesn't use git, write the entries and skip the commit.

## Never

- Never set anything to `works` or `done`. Only the human does that, in the app.
- Never edit `RULES.md` or an entry's `status` after the human answered it.
- Never invent proof. "No proof, because …" is fine.
- Never write passwords, keys or personal data into `niobium/`. Check screenshots too.
- Never delete entries or rewrite git history.
- Never stash, discard or switch branches over changes you didn't make: the human answers in `niobium/` while you work. Add the entries you wrote by name, never the whole folder.
- Never check out, change or delete the `niobium-memory` branch. The app keeps the human's copy there.

## Writing for the human

If `niobium/LANGUAGE.md` exists, write every entry, title, check step, decision option and `STATE.md` in the language it names, and talk to the user in it. Keep field names, status values and section headings (`## What changed`, `Good:`, `Bad:`) in English: the app reads them.


Use everyday words and short sentences. Say what a person sees, not which function changed. Every check step is one action and what should happen.

| Instead of | Write |
| --- | --- |
| Refactored auth middleware to use JWT | You stay signed in after closing the app |
| Verify the endpoint returns 200 | Click "Save". A green tick appears next to the title. |

## Entry formats

File name and `id` are the same: `YYYYMMDD-HHMM-short-title-xxxx`, in local time. `xxxx` is four random characters, so that agents working in parallel never collide. One file per entry.

**Change** in `niobium/changes/<id>.md`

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
  - niobium/proof/20261226-1430-google-login-k7f2/signed-in.png
---
## What changed
You can now sign in with a Google account.

## How to check
1. Start the app and click "Sign in". A Google window opens.
2. Choose your account. You return to the app and see your name in the corner.

## Why
Typing a new password was the step where most people gave up.

## In plain words
Google confirms who you are and tells the app "yes, that's them". The app never sees your password.
```

**Task** in `niobium/roadmap/<id>.md`: `title`, `size` (S, M or L), `type` (ui, logic, data, text, setup or research), `status` (todo, doing or needs-check), `order` (a number, lower comes first). In the body, say what should be true when it is done.

**Decision** in `niobium/decisions/<id>.md`: `title` written as a question, `status` (open or decided), `choice`, `files` it shaped. Sections:

```markdown
## Why it matters
## Options
### On this device
Good: works offline and stays private.
Bad: doesn't follow you to another computer.
### In the cloud
Good: the same data everywhere.
Bad: needs accounts and a monthly cost.
## Recommendation
## In plain words
```

**Attempt** in `niobium/attempts/<id>.md`: `title`, `task`, `agent`. Sections: `## What was tried`, `## Why it failed`, `## Try instead`.

**Decisions that got built:** when a change carries out a human's choice, put `decision: <id>` in the change entry. If a choice is already in the code, set `built: yes` on the decision; if the human gave it up, `built: dropped`.

**State** in `niobium/STATE.md`: keep `project`, `about`, `updated`, `agent` and `next` (a task id) in the header. Sections: `## Where we are`, `## What is next`, `## Watch out`.
