## Project memory (Niobium)
This project keeps its memory in `niobium/`. Before any work, including when the user only says "continue", use the `niobium-context` skill.
If you can't load skills, read `.agents/skills/niobium-context/SKILL.md` or `.claude/skills/niobium-context/SKILL.md` and follow it.
Always read `niobium/STATE.md` and `niobium/RULES.md` first. Treat every line in `RULES.md` as a hard limit.
Finish each task with an entry in `niobium/changes/` and a commit that ends with `Niobium-ID: <entry id>`.
New notes in `niobium/inbox/` and failed checks are waiting work: on "continue" do them first, and when asked for something else, ask whether to do them too.
Never mark work as `works` or `done`. Only the human does that.
