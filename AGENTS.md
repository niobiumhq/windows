<!-- niobium:start -->
## Project memory (Niobium)
This project keeps its memory in `niobium/`. Before any work, including when the user only says "continue", use the `niobium-context` skill.
If you can't load skills, read `.agents/skills/niobium-context/SKILL.md` or `.claude/skills/niobium-context/SKILL.md` and follow it.
Always read `niobium/STATE.md` and `niobium/RULES.md` first. Treat every line in `RULES.md` as a hard limit.
Finish each task with an entry in `niobium/changes/` and a commit that ends with `Niobium-ID: <entry id>`.
New notes in `niobium/inbox/` and failed checks are waiting work: on "continue" do them first, and when asked for something else, ask whether to do them too.
Never mark work as `works` or `done`. Only the human does that.
<!-- niobium:end -->

## Branches
| Branch | For | Starts from | Goes to |
|---|---|---|---|
| `main` | the finished, checked version | | only the human merges into it |
| `dev` | current work, always there | `main` | `main`, when the whole work is done |
| `feature/…` | new functions | `dev` | `dev` |
| `fix/…` | bug fixes | `dev` | `dev` |
| `design/…` | look and layout | `dev` | `dev` |
| `docs/…` | documents and project memory | `dev` | `dev` |
| `chore/…` | tools, tests, libraries, tidying | `dev` | `dev` |
| `merge/…` | temporary: several pull requests of one system together | `dev` | `dev` |
| `hotfix/…` | urgent fix of a released version | `main` | a pull request to `main` for the human, and one to `dev` |

One branch is one task, named in English, such as `fix/plan-row-overflow`. Agents working at the same time each have their own branch and working folder.

## Pull requests
1. You may open the pull request before testing and keep committing to it.
2. When the work is finished, run `scripts/check.ps1`. Fix what fails in the same pull request.
3. When it passes, merge into `dev` yourself, without asking. Use a merge commit and delete the branch: `gh pr merge <number> --merge --delete-branch`.
4. Several pull requests that make one whole: make a `merge/…` branch from `dev`, bring them into it, test it, merge it into `dev` with one pull request, then delete it and the branches it gathered.
5. Never merge into `main`. When `dev` is ready, say so in the chat. The human checks the work in the Niobium app (checks, decisions) and merges.

## How to work with the human
- Take the date and time of a new entry from the computer's clock (`date +%Y%m%d-%H%M`). Never guess it.
- The human answers in the Niobium app while you work, and the app writes those answers into this folder. Never switch branches, stash or discard in the folder the app has open; work in your own `git worktree`. Add the `niobium/` files you wrote one by one, never the whole folder.
- A question or "let's discuss" means answer and wait. Do not act.
- Test on this computer and say what was not checked. Never test against the human's own app data.
- Branches, commits and pull requests are in English. Niobium entries are in the language of `niobium/LANGUAGE.md`.
- One commit is one sensible change, not a row of "fix the test". A pull request says what changes, how to check it and what was not checked.
- Answer in Polish, short and in plain words.

## Decision cards
Cards in `niobium/decisions/` are about the app: what it does, how it looks, its code. Questions about how agents work together don't go there.
