import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { call } from "../lib/api";
import { spring } from "../lib/motion";
import { act, complain, entry, get, remove, open, refresh, set, useStore } from "../lib/store";
import { agentName, ago, part, builtText } from "../lib/text";
import { cap, msg, t } from "../lib/i18n";
import type { Entry, Guard, Snapshot } from "../lib/types";
import { PastedPreview, usePasteImage } from "../parts/Answer";
import { Inline } from "../parts/Markdown";
import { ThoughtField } from "../parts/Overlays";
import { Button, Empty, IconButton, Page, Segmented } from "../parts/ui";

const SUB = {
  decisions: msg("What was asked, what you chose, and why."),
  graveyard: msg("Ideas that didn't work. Agents read these first, so nobody digs here twice."),
  rules: msg("The lines no agent may cross. Only you can move them."),
  thoughts: msg("What you noticed, for the next agent."),
};

export function Memory({ snap }: { snap: Snapshot }) {
  const tab = useStore((s) => s.memory);
  const of = (k: Entry["kind"]) => snap.entries.filter((e) => e.kind === k);
  return (
    <Page title={t("Memory")} sub={t(SUB[tab])} actions={<Segmented label={t("Show")} value={tab} onChange={(memory) => set({ memory })} options={[{ value: "decisions", label: t("Decisions") }, { value: "graveyard", label: t("Didn't work") }, { value: "rules", label: t("Red lines") }, { value: "thoughts", label: t("Thoughts") }]} />}>
      <motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring.move}>
        {tab === "decisions" && <Decisions all={of("decision")} />}
        {tab === "graveyard" && <Graveyard all={of("attempt")} />}
        {tab === "rules" && <Rules snap={snap} />}
        {tab === "thoughts" && <Thoughts all={of("note")} snap={snap} />}
      </motion.div>
    </Page>
  );
}

/** Question small, answer big: the answer is what people come back for. */
function Decisions({ all }: { all: Entry[] }) {
  if (!all.length) return <Empty title={t("No decisions yet")}>{t("When an agent has a real choice to make, the question and the reason are kept here.")}</Empty>;
  return (
    <div className="answers">
      {[...all.filter((e) => e.status === "open"), ...all.filter((e) => e.status !== "open")].map((e) => (
        <div key={e.id} className="mem-card">
          <button type="button" data-from={`mem-${e.id}`} data-open={e.status === "open" || undefined} onClick={() => open(e.id, "mem")}>
            <span>{e.title}</span>
            <b>{e.fields.choice || t("Waiting for you")}</b>
            <small>{part.chosen(e) ? <Inline text={part.chosen(e).split("\n")[0]} /> : e.status === "open" ? t("Asked by {agent}, {when}", { agent: agentName(e.agent), when: ago(e.created) }) : ago(e.created)}{builtText(e, get().snap?.entries ?? []) && ` · ${builtText(e, get().snap?.entries ?? [])}`}</small>
          </button>
          <IconButton label={t("Delete decision “{title}”", { title: e.title })} title={t("Delete")} icon={Trash2} className="mem-del" onClick={() => remove(e, t("Removed from the notes."))} />
        </div>
      ))}
    </div>
  );
}

function Graveyard({ all }: { all: Entry[] }) {
  if (!all.length) return <Empty title={t("Nothing has failed yet")}>{t("When something doesn't work, the reason is kept, so the next agent doesn't try it again.")}</Empty>;
  return (
    <div className="graves">
      {all.map((e, i) => (
        <div key={e.id} className="mem-card">
          <button type="button" data-from={`mem-${e.id}`} onClick={() => open(e.id, "mem")}>
            <h2><span>{e.title}<motion.i initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.35, delay: 0.15 + i * 0.06, ease: [0.3, 0, 0.1, 1] }} /></span></h2>
            {part.failed(e) && <p><Inline text={part.failed(e)} /></p>}
            {part.instead(e) && <p className="instead"><b>{t("Try instead")}</b> <Inline text={part.instead(e)} /></p>}
            <small>{[e.fields.found_by === "human" ? t("You tested it") : e.agent && agentName(e.agent), ago(e.created)].filter(Boolean).join(", ")}</small>
          </button>
          <IconButton label={t("Delete “{title}”", { title: e.title })} title={t("Delete")} icon={Trash2} className="mem-del" onClick={() => remove(e, t("Removed from the notes."))} />
        </div>
      ))}
    </div>
  );
}

export const COMMON_RULES = [msg("Don't add libraries without asking me."), msg("Don't delete anything a user saved."), msg("Never spend money or create paid accounts."), msg("Don't change the login without asking me."), msg("Everything must work without the internet.")];

/** Red lines, drawn as one. */
function Rules({ snap }: { snap: Snapshot }) {
  const [text, setText] = useState("");
  const rules = snap.rules.map((r) => r.text);
  const save = (n: string[], done?: string) => act("set_rules", { rules: n }, done);
  const add = async () => {
    if (text.trim() && (await save([...rules, text.trim()], t("Every agent respects this from now on.")))) setText("");
  };
  // A rule may have been added in English or in the language shown now.
  const has = (i: string) => rules.some((r) => r.toLowerCase().slice(0, 18) === i.toLowerCase().slice(0, 18));
  const ideas = COMMON_RULES.filter((i) => !has(i) && !has(t(i))).map((i) => t(i));
  return (
    <>
      {snap.guards.map((g) => <Difference key={g.path} g={g} />)}
      <div className="redline">
        <ul>
          <AnimatePresence initial={false}>
            {snap.rules.map((r, i) => (
              <motion.li key={r.text} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring.quick}>
                <div>
                  <p className="md grow"><Inline text={r.text} />{r.paths.length > 0 && <small>{t("Watched. You hear about it when something changes here.")}</small>}</p>
                  <IconButton label={t("Remove the rule: {rule}", { rule: r.text })} icon={Minus} onClick={() => void save(rules.filter((_, j) => j !== i), t("Rule removed."))} />
                </div>
                <motion.i initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.5, delay: Math.min(i, 6) * 0.06, ease: [0.3, 0, 0.1, 1] }} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <div className="new">
          <input placeholder={t("Add a red line, like “Don't touch `src/login/`”")} aria-label={t("New red line")} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void add()} />
          <Button tone="bad" disabled={!text.trim()} onClick={() => void add()}>{t("Add")}</Button>
        </div>
      </div>
      <p className="hint">{t("Put a folder or file between backticks, like `src/login/`, and Niobium watches it for you.")}</p>
      {ideas.length > 0 && (
        <section className="part">
          <h2>{t("Common ones")}</h2>
          <ul className="ideas">{ideas.map((i) => <li key={i}><button type="button" onClick={() => void save([...rules, i], t("Every agent respects this from now on."))}><Plus size={16} strokeWidth={1.75} aria-hidden />{i}</button></li>)}</ul>
        </section>
      )}
    </>
  );
}

function Difference({ g }: { g: Guard }) {
  const a = g.before.replace(/\r/g, "").split("\n");
  const b = g.after.replace(/\r/g, "").split("\n");
  const lines = [...a.filter((l) => l.trim() && !b.includes(l)).map((l) => ["del", l]), ...b.filter((l) => l.trim() && !a.includes(l)).map((l) => ["add", l])];
  return (
    <motion.section className="slip bad differ" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <h2>{g.what === "rules" ? t("Your red lines were changed outside the app") : t("The agent instructions in {path} were changed", { path: g.path })}</h2>
      <p>{g.after ? t("Until you decide, your own version stays in force here.") : t("The file or its Niobium part is gone.")}</p>
      <ul className="lines mono">{lines.map(([k, l], i) => <li key={i} className={k}><b aria-label={k === "del" ? t("Removed") : t("Added")}>{k === "del" ? "−" : "+"}</b><span>{l}</span></li>)}</ul>
      <div className="acts">
        <Button onClick={() => void act("resolve_guard", { file: g.path, keep: true }, t("Kept."))}>{t("Keep the change")}</Button>
        <Button tone="accent" onClick={() => void act("resolve_guard", { file: g.path, keep: false }, t("Your version is back."))}>{t("Restore my version")}</Button>
      </div>
    </motion.section>
  );
}

/** You write on the right, agents answer on the left with what they did. */
function Thoughts({ all, snap }: { all: Entry[]; snap: Snapshot }) {
  const [text, setText] = useState("");
  const paste = usePasteImage();
  const end = useRef<HTMLDivElement>(null);
  const known = useRef(all.length);
  useEffect(() => {
    if (all.length > known.current) end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
    known.current = all.length;
  }, [all.length]);
  const send = async () => {
    const body = text.trim() || (paste.image ? t("Screenshot attached") : "");
    if (!body) return;
    const r = await act("add_note", { text: body });
    if (r) {
      if (paste.image && r.id) {
        await call("attach_proof", { path: snap.root, id: r.id, name: paste.image.name, data: paste.image.base64 }).catch(complain);
        await refresh();
      }
      setText("");
      paste.clear();
    }
  };
  return (
    <div className="chat" onPaste={paste.onPaste}>
      {!all.length && <Empty title={t("Say what you notice")}>{t("“This screen feels crowded” is enough. The next agent reads it before it starts.")}</Empty>}
      <AnimatePresence initial={false}>
        {[...all].reverse().map((e, i, l) => {
          const answer = entry(snap, e.fields.answer ?? "");
          return (
            <motion.div key={e.id} className="said" initial={{ opacity: 0, y: 24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} transition={spring.move} style={{ transformOrigin: "100% 100%" }}>
              {(!i || l[i - 1].created.slice(0, 10) !== e.created.slice(0, 10)) && <time>{cap(ago(e.created))}</time>}
              <div className="mine-row">
                <IconButton label={t("Delete thought")} title={t("Delete")} icon={Trash2} className="thought-del" onClick={() => remove(e, t("Thought removed."))} />
                <button type="button" className="mine" data-from={`mem-${e.id}`} onClick={() => open(e.id, "mem")}>{e.sections[0]?.body.trim() || e.title}</button>
              </div>
              <small>{e.status === "new" ? t("Not read yet") : e.status === "seen" ? t("Read") : t("Handled")}</small>
              {answer && <><button type="button" className="theirs" data-from={`ans-${answer.id}`} onClick={() => open(answer.id, "ans")}><b>{answer.title}</b>{part.what(answer) && <span><Inline text={part.what(answer).split("\n")[0]} /></span>}</button><small className="left">{agentName(answer.agent)}</small></>}
            </motion.div>
          );
        })}
      </AnimatePresence>
      <div ref={end} className="composerow glass">
        <PastedPreview image={paste.image} clear={paste.clear} />
        <ThoughtField text={text} setText={setText} hasImage={!!paste.image} send={() => void send()} />
      </div>
    </div>
  );
}
