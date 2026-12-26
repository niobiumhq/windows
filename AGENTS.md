<!-- niobium:start -->
## Project memory (Niobium)
This project keeps its memory in `niobium/`. Before any work, including when the user only says "continue", use the `niobium-context` skill.
If you can't load skills, read `.agents/skills/niobium-context/SKILL.md` or `.claude/skills/niobium-context/SKILL.md` and follow it.
Always read `niobium/STATE.md` and `niobium/RULES.md` first. Treat every line in `RULES.md` as a hard limit.
Finish each task with an entry in `niobium/changes/` and a commit that ends with `Niobium-ID: <entry id>`.
New notes in `niobium/inbox/` and failed checks are waiting work: on "continue" do them first, and when asked for something else, ask whether to do them too.
Never mark work as `works` or `done`. Only the human does that.
<!-- niobium:end -->

## Handing work to another agent
The human wants a checked checkpoint on `main` at every switch.
1. The agent that finishes pushes its branch and opens a pull request. It does not merge its own work.
2. The agent that takes over reviews the pull request and waits for every GitHub check to pass.
3. If all is well, it merges with a merge commit (no squash, no rebase) and starts its own branch from `main`.
4. If something is wrong, it fixes it in the pull request first, or tells the human.

## Decision cards
Cards in `niobium/decisions/` are about the app: what it does, how it looks, its code. Questions about how agents work together don't go there.
