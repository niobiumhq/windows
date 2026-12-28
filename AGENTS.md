<!-- niobium:start -->
## Project memory (Niobium)
This project keeps its memory in `niobium/`. Before any work, including when the user only says "continue", use the `niobium-context` skill.
If you can't load skills, read `.agents/skills/niobium-context/SKILL.md` or `.claude/skills/niobium-context/SKILL.md` and follow it.
Always read `niobium/STATE.md` and `niobium/RULES.md` first. Treat every line in `RULES.md` as a hard limit.
Finish each task with an entry in `niobium/changes/` and a commit that ends with `Niobium-ID: <entry id>`.
New notes in `niobium/inbox/` and failed checks are waiting work: on "continue" do them first, and when asked for something else, ask whether to do them too.
Never mark work as `works` or `done`. Only the human does that.
<!-- niobium:end -->

## Pull requests
Nobody commits to `main` directly. The red lines in `niobium/RULES.md` say the rest.
1. Work on your own branch and open a pull request. GitHub checks run only there.
2. Watch the checks. When one fails, fix it with more commits in the same pull request.
3. When all pass, the human merges, or you do if the human tells you to. Use a merge commit (no squash, no rebase). GitHub then deletes the branch.
4. An agent that takes over reads the open pull request first, then starts its own branch from `main`.

## Decision cards
Cards in `niobium/decisions/` are about the app: what it does, how it looks, its code. Questions about how agents work together don't go there.
