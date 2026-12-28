import { animate, AnimatePresence, motion, useReducedMotionConfig } from "motion/react";
import { ArrowRight, ArrowUpRight, Check, ChevronLeft, ChevronRight, ClipboardCheck, RefreshCw, Rocket, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { call, isDesktop } from "../lib/api";
import { arrive, spring } from "../lib/motion";
import { act, checkUpdates, complain, get, getNewest, go, open, refresh, set, toast, useStore } from "../lib/store";
import { fromCore, lang, msg, t, tn } from "../lib/i18n";
import { agentName, ago, nextTask, options, part, plan, SIZE, steps, typeName, waiting } from "../lib/text";
import type { Audit, Entry, Snapshot } from "../lib/types";
import { clearSteps, Sides, Steps, WentWrong } from "../parts/Answer";
import { placeOnLine, ProjectLine } from "../parts/Line";
import { Inline, Markdown } from "../parts/Markdown";
import { Picture, useProof } from "../parts/Proof";
import { SuggestionLine } from "../parts/Suggestion";
import { Button, CopyButton, Crossed, IconButton, Tick, useKeys } from "../parts/ui";

type Pile = "check" | "decide" | "next";
const PILES: Pile[] = ["check", "decide", "next"];
const NAME: Record<Pile, string> = { check: msg("Check"), decide: msg("Decide"), next: msg("Next step") };
const NONE: Record<Pile, string> = { check: msg("Nothing to check"), decide: msg("No open questions"), next: msg("Nothing planned") };

/**
 * Three answers at a glance, and one of them open on the desk, big enough to be
 * dealt with right there. Below runs the line: the whole project.
 */
export function Home({ snap }: { snap: Snapshot }) {
  const audit = useStore((s) => s.audit);
  const away = useStore((s) => s.away);
  const next = nextTask(snap);
  const piles: Record<Pile, Entry[]> = {
    check: snap.entries.filter(waiting).reverse(), // Oldest first: newer work may build on it.
    decide: snap.entries.filter((e) => e.kind === "decision" && e.status === "open").reverse(),
    next: next ? [next] : [],
  };
  const [want, setWant] = useState<Pile>("check");
  const [turn, setTurn] = useState(0);
  const [won, setWon] = useState(false);
  // The pile the person chose stays until it is empty.
  const on = piles[want].length ? want : (PILES.find((p) => piles[p].length) ?? "next");
  const list = piles[on];
  const [held, setHeld] = useState<Entry | null>(null); // Keeps the answered change until its spark has left.
  const e = held ?? list[Math.min(turn, list.length - 1)];
  useProof(piles.check[0]);
  useProof(piles.check[1]); // The next one must not arrive without its picture.

  const last = snap.entries.find((x) => x.agent);
  const now = snap.state.sections.find((s) => s.title.toLowerCase() === "where we are")?.body.split("\n\n")[0] || snap.state.about;
  const sentences = now.split(/(?<=[.!?])\s+(?=\p{Lu})/u);
  const [more, setMore] = useState(false);
  const queued = piles.check.length + piles.decide.length;
  const page = useRef<HTMLDivElement>(null);
  const calm = useReducedMotionConfig();
  const pick = (p: Pile) => {
    setTurn(0);
    setWant(p);
    page.current?.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
  };

  return (
    <div ref={page} className="page home" tabIndex={-1}>
      <div className="inner wide">
        <header className="hello">
          <div>
            <h1 className="title">{t("Where did we leave off?")}</h1>
            <p><Inline text={more ? now : sentences.slice(0, 2).join(" ")} />{sentences.length > 2 && <> <button type="button" className="link" aria-expanded={more} onClick={() => setMore(!more)}>{more ? t("Less") : t("More")}</button></>}{last && <span> {t("{agent} was here {when}.", { agent: agentName(last.agent), when: ago(last.created) })}</span>}</p>
          </div>
          {queued > 1 && <Button icon={ClipboardCheck} title={t("Go through everything, one at a time")} onClick={() => set({ checkin: true })}>{t("Check in")} ({queued})</Button>}
        </header>
        <AnimatePresence>
          {away.length > 0 && (
            <motion.div key="away" className="away" exit={{ opacity: 0, height: 0, marginBottom: 0 }} transition={spring.quick}>
              <p><b>{t("While you were away")}</b> {away.map(fromCore).join(" ")}</p>
              <IconButton label={t("Hide")} icon={X} onClick={() => set({ away: [] })} />
            </motion.div>
          )}
        </AnimatePresence>
        {audit && <Guard audit={audit} snap={snap} />}
        {!snap.entries.length ? (
          <First />
        ) : (
          <>
            <div className="desk" data-won={won || undefined}>
              <div className="signals">{PILES.map((p) => <Signal key={p} pile={p} list={piles[p]} on={p === on} pick={() => pick(p)} />)}</div>
              <Stage key={on} pile={on} e={e} snap={snap} at={Math.min(turn, list.length - 1)} of={list.length} flip={(d) => setTurn((t) => (Math.min(t, list.length - 1) + d + list.length) % list.length)} hold={setHeld} won={setWon} />
            </div>
            <ProjectLine snap={snap} />
          </>
        )}
        <Newest snap={snap} />
      </div>
    </div>
  );
}

/** A number, its name and the first thing behind it. */
function Signal({ pile, list, on, pick }: { pile: Pile; list: Entry[]; on: boolean; pick: () => void }) {
  const inside = (
    <>
      {pile === "next" ? <span className="n" data-none={!list.length || undefined}><ArrowRight size={24} strokeWidth={1.75} aria-hidden /></span> : <motion.span key={list.length} className="n" data-none={!list.length || undefined} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={spring.quick}>{list.length}</motion.span>}
      <span className="grow">
        <b>{t(NAME[pile])}</b>
        <span className="clip">{list[0]?.title ?? t(NONE[pile])}</span>
      </span>
    </>
  );
  // The open one is described by the stage itself.
  if (on) return <div className="signal" data-on aria-hidden><motion.i layoutId="lit" transition={spring.move} />{inside}</div>;
  if (!list.length) return <section className="signal" aria-label={t(NAME[pile])}>{inside}</section>;
  return <section className="signal" aria-label={t(NAME[pile])}><button type="button" onClick={pick}>{inside}</button></section>;
}

/** The answer falls onto the line and becomes part of the project. */
async function spark(from: HTMLElement | null, id: string) {
  const goal = placeOnLine(id);
  if (!from || !goal) return;
  const [a, b] = [from.getBoundingClientRect(), goal.getBoundingClientRect()];
  const dot = document.createElement("i");
  dot.className = "spark";
  document.body.append(dot);
  const x = [a.x + a.width / 2, b.x + b.width / 2];
  const y = [a.y + a.height / 2, b.y + b.height / 2];
  void animate(dot, { x }, { duration: 0.36, ease: [0.3, 0, 0.4, 1] });
  await animate(dot, { y, scale: [1, 0.5] }, { duration: 0.36, ease: [0.6, 0, 0.8, 0.6] });
  goal.dataset.landed = "";
  void animate(dot, { opacity: 0, scale: 3 }, { duration: 0.24 }).then(() => dot.remove());
}

function Stage({ pile, e, snap, at, of, flip, hold, won }: { pile: Pile; e: Entry | undefined; snap: Snapshot; at: number; of: number; flip: (d: number) => void; hold: (e: Entry | null) => void; won: (v: boolean) => void }) {
  const ref = useRef<HTMLElement>(null);
  const [ticked, setTicked] = useState(false);
  const [failing, setFailing] = useState(false);
  const calm = useReducedMotionConfig();
  useEffect(() => setFailing(false), [e?.id]);

  const works = async () => {
    if (!e || ticked) return;
    hold(e);
    setTicked(true);
    won(true);
    const wait = (ms: number) => new Promise((d) => setTimeout(d, ms));
    // The click counts at once. The tick gets a moment before it falls onto the line.
    const [r] = await Promise.all([
      call<{ token: string }>("verdict", { path: get().snap?.root, id: e.id, works: true }).catch((x) => (toast(fromCore(x.message), "bad"), null)),
      wait(300).then(() => (calm ? undefined : spark(ref.current?.querySelector(".ticked svg") as HTMLElement | null, e.id))),
    ]);
    await refresh();
    hold(null);
    setTicked(false);
    won(false);
    if (!r) return;
    clearSteps(e.id);
    toast(t("Great. It's part of your project now."), "ok", {
      undo: async () => {
        try {
          await call("take_back", { token: r.token });
          await refresh();
          toast(t("Taken back."), "plain");
        } catch (x) {
          toast(fromCore(x instanceof Error ? x.message : (x as { message?: string })?.message ?? "") || t("Could not take that back."), "bad");
        }
      },
    });
  };
  const free = () => !document.querySelector("[aria-modal]");
  useKeys(pile === "check" && e ? { w: () => free() && !failing && ref.current?.querySelector<HTMLButtonElement>(".btn.ok")?.focus(), d: () => free() && setFailing(true), Escape: () => free() && setFailing(false) } : {});
  const pager = e && <Pager at={at} of={of} flip={flip} e={e} />;

  return (
    <section ref={ref} className="stage" aria-label={t(NAME[pile])} data-from={e && `home-${e.id}`}>
      {!e ? (
        <motion.div className="stage-in quiet" {...arrive()}><Done snap={snap} /></motion.div>
      ) : (
        <motion.div key={e.id} className={`stage-in ${pile}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring.move}>
          {pile === "check" ? <CheckStage e={e} failing={failing} setFailing={setFailing} works={() => void works()} hold={hold} pager={pager} /> : pile === "decide" ? <DecideStage e={e} pager={pager} /> : <NextStage e={e} snap={snap} pager={pager} />}
        </motion.div>
      )}
      <AnimatePresence>{ticked && <motion.div className="ticked" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}><Tick size={96} /></motion.div>}</AnimatePresence>
    </section>
  );
}

function Pager({ at, of, flip, e }: { at: number; of: number; flip: (d: number) => void; e: Entry }) {
  return (
    <div className="pager">
      <span>{e.claimed ? t("A file says it works, you never confirmed it") : e.agent ? `${agentName(e.agent)}, ${ago(e.created)}` : t("Added {when}", { when: ago(e.created) })}</span>
      <span className="grow" />
      {of > 1 && <span className="flip"><IconButton label={t("Previous")} icon={ChevronLeft} onClick={() => flip(-1)} /><span>{t("{at} of {of}", { at: at + 1, of })}</span><IconButton label={t("Following")} icon={ChevronRight} onClick={() => flip(1)} /></span>}
      <IconButton label={t("Open the full page")} icon={ArrowUpRight} onClick={() => open(e.id, "home")} />
    </div>
  );
}

function CheckStage({ e, failing, setFailing, works, hold, pager }: { e: Entry; failing: boolean; setFailing: (v: boolean) => void; works: () => void; hold: (e: Entry | null) => void; pager: ReactNode }) {
  const proof = useProof(e);
  const shot = proof?.find((i) => i.kind === "image");
  return (
    <>
      {(shot || (!proof && e.proof.length > 0)) && (
        <button type="button" className="pane" aria-label={t("Open the proof")} onClick={() => open(e.id, "home")}>
          {shot && <Picture url={shot.url!} alt={t("Screenshot from the agent")} />}
        </button>
      )}
      <div className="side">
        {pager}
        <div className="scroll">
          <AnimatePresence mode="popLayout" initial={false}>
            {failing ? (
              <motion.div key="f" initial={{ opacity: 0, x: 32 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 32 }} transition={spring.move}><WentWrong e={e} beforeSend={() => hold(e)} back={() => (hold(null), setFailing(false))} sent={() => (hold(null), setFailing(false))} /></motion.div>
            ) : (
              <motion.div key="c" initial={{ opacity: 0, x: -32 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -32 }} transition={spring.move}>
                <h2>{e.title}</h2>
                <div className="soft"><Markdown text={part.what(e)} /></div>
                <Steps id={e.id} list={steps(part.check(e))} />
                {!shot && e.proof.length > 0 && <button type="button" className="link" onClick={() => open(e.id, "home")}>{t("Show proof")}</button>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {!failing && (
          <div className="acts">
            <Button size="big" title="D" onClick={() => setFailing(true)}>{t("Doesn't work")}</Button>
            <Button size="big" tone="ok" icon={Check} title={t("W, then Enter")} onClick={works}>{t("Works")}</Button>
          </div>
        )}
      </div>
    </>
  );
}

function DecideStage({ e, pager }: { e: Entry; pager: ReactNode }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const opts = options(e);
  const choose = async (name: string) => {
    if (chosen) return;
    setChosen(name);
    await new Promise((r) => setTimeout(r, 320));
    if (!(await act("decide", { id: e.id, choice: name }, t("Decided: {name}.", { name })))) setChosen(null);
  };
  return (
    <div className="side">
      {pager}
      <h2>{e.title}</h2>
      {part.why(e) && <div className="soft"><Markdown text={part.why(e)} /></div>}
      {opts.length > 0 ? (
        <div className="versus">
          {opts.slice(0, 3).map((o) => (
            <motion.div key={o.name} className="option" data-on={chosen === o.name || undefined} animate={{ opacity: chosen && chosen !== o.name ? 0.3 : 1, scale: chosen && chosen !== o.name ? 0.98 : 1 }} transition={spring.quick}>
              <h3>{o.name}</h3>
              <Sides o={o} />
              <span className="grow" />
              <Button aria-label={t("Choose: {name}", { name: o.name })} icon={chosen === o.name ? Check : undefined} tone={chosen === o.name ? "accent" : ""} onClick={() => void choose(o.name)}>{chosen === o.name ? t("Chosen") : t("Choose this")}</Button>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="acts"><Button size="big" tone="accent" onClick={() => open(e.id, "home")}>{t("Answer in your own words")}</Button></div>
      )}
      <p className="hint">{part.advice(e) && <><b>{t("{agent} suggests", { agent: agentName(e.agent) })}</b> <Inline text={part.advice(e)} /> </>}<button type="button" className="link" onClick={() => open(e.id, "home")}>{opts.length > 3 ? t("See all {n} options", { n: opts.length }) : t("Answer in your own words")}</button></p>
    </div>
  );
}

function NextStage({ e, snap, pager }: { e: Entry; snap: Snapshot; pager: ReactNode }) {
  const [prompt, setPrompt] = useState("");
  const [sent, setSent] = useState(0);
  const launchTool = useStore((s) => s.settings.launchTool);
  const code = lang();
  const load = () => call<string>("start_prompt", { path: snap.root, id: e.id, lang: code });
  useEffect(() => void load().then(setPrompt, () => setPrompt("")), [e.id, snap.revision, code]);
  const launch = async () => {
    try {
      const text = await load();
      await navigator.clipboard.writeText(text).catch(() => Promise.reject(new Error(t("Couldn't copy the request, so the tool wasn't opened. Try again."))));
      await call("launch_agent", { path: snap.root, tool: launchTool });
      setSent((n) => n + 1);
      toast(t("Copied prompt and opened {tool}.", { tool: launchTool }), "ok");
    } catch (err) {
      complain(err);
    }
  };
  return (
    <>
      <div className="pane paper" aria-hidden>
        <motion.div key={sent} initial={sent ? { y: 32, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={spring.move}><p>{prompt}</p></motion.div>
        <AnimatePresence>{sent > 0 && <motion.div key={`s${sent}`} initial={{ y: 0, opacity: 1 }} animate={{ y: -200, opacity: 0, scale: 0.9 }} transition={{ duration: 0.32, ease: [0.4, 0, 0.7, 0.4] }}><p>{prompt}</p></motion.div>}</AnimatePresence>
      </div>
      <div className="side">
        {pager}
        <div className="scroll">
          <h2>{e.title}</h2>
          <div className="soft"><Markdown text={part.done(e)} /></div>
          <p className="facts">{[part.wrong(e) && t("Second try"), t(SIZE[e.size || "M"]), typeName(e.type)].filter(Boolean).join(", ")}</p>
          {part.wrong(e) && <div className="slip"><Markdown text={part.wrong(e)} /></div>}
          <SuggestionLine task={e} />
        </div>
        <div className="acts">
          {isDesktop && launchTool && <Button size="big" icon={Rocket} onClick={() => void launch()}>{t("Open {tool}", { tool: launchTool })}</Button>}
          <CopyButton size="big" label={t("Copy start prompt")} text={() => load().catch((x) => (toast(fromCore(x.message), "bad"), ""))} onDone={() => (setSent((n) => n + 1), toast(t("Paste it into your agent."), "plain"))} />
        </div>
      </div>
    </>
  );
}

function Done({ snap }: { snap: Snapshot }) {
  const doing = plan(snap).doing[0];
  const shots = snap.entries.filter((x) => x.kind === "change" && x.proof.length).slice(0, 5);
  return (
    <>
      {shots.length > 0 && <button type="button" className="fan" aria-label={t("Look back at what was built")} onClick={() => set({ travel: {} })}>{shots.reverse().map((x, i) => <Snap key={x.id} e={x} i={i - (shots.length - 1) / 2} />)}</button>}
      <h2 className="title">{doing ? t("Nothing for you right now") : t("You're all caught up")}</h2>
      <p className="soft">{doing ? t("{agent} is working on “{title}”. It appears here when it's ready to try.", { agent: agentName(doing.agent), title: doing.title }) : t("Everything is checked and decided. What should happen next?")}</p>
      <Button size="big" tone="accent" onClick={() => go("roadmap")}>{t("Plan a task")}</Button>
    </>
  );
}

/** One of the last pictures, held like a card in a hand. */
function Snap({ e, i }: { e: Entry; i: number }) {
  const shot = useProof(e, "first-image")?.[0];
  if (!shot) return null;
  return <motion.img src={shot.url} alt="" decoding="sync" style={{ "--i": i } as React.CSSProperties} initial={{ opacity: 0, y: 64 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring.move, delay: (i + 2) * 0.04 }} />;
}

function First() {
  return (
    <motion.section className="desk" {...arrive()}>
      <div className="stage-in quiet">
        <h2 className="title">{t("Let your agent look around first")}</h2>
        <p className="soft">{t("Paste this request into Claude Code, Codex or Antigravity, opened in this project. It describes the project here in plain words and suggests what to do next.")}</p>
        <CopyButton size="big" label={t("Copy the first request")} text={() => call<string>("helper_prompt", { kind: "first", detail: "", lang: lang() })} />
      </div>
    </motion.section>
  );
}

/** Whether this computer and the server have the same version. Quiet, unless updates are waiting or something went wrong. */
function Newest({ snap }: { snap: Snapshot }) {
  const sync = useStore((s) => s.sync);
  const branch = snap.git.branch;
  const ahead = snap.git.ahead ?? 0;
  const behind = snap.git.behind ?? 0;
  const alone = [
    fromCore(sync.error ?? ""),
    behind > 0 ? tn(behind, "{n} newer update available on the server", "{n} newer updates available on the server") : "",
    ahead > 0 ? tn(ahead, "{n} change only on this computer until your agent sends it", "{n} changes only on this computer until your agent sends them") : "",
    snap.git.remote && branch && !snap.git.upstream ? t("This branch is not connected to a server") : "",
  ].filter(Boolean);
  const calm = [
    sync.error ? "" : sync.busy ? t("Getting the newest version…") : sync.checking ? t("Checking for updates…") : sync.at ? t("Newest version checked {when}", { when: ago(new Date(sync.at).toISOString()) }) : "",
    branch && !["main", "master", "dev", "develop"].includes(branch) ? t("This is a side branch ({branch}), not the main one", { branch }) : "",
  ].filter(Boolean);
  if (!alone.length && !calm.length && !snap.git.upstream) return null;
  return (
    <footer className="newest">
      <p>{alone.length > 0 && <b>{alone.join(". ")}</b>}{alone.length > 0 && calm.length > 0 && ". "}{calm.join(". ")}</p>
      {sync.error && <CopyButton size="small" tone="" label={t("Ask your agent")} text={() => call<string>("helper_prompt", { kind: "sync", detail: sync.error ?? "", lang: lang() })} />}
      {snap.git.upstream && behind > 0 && <Button size="small" tone="accent" icon={RefreshCw} disabled={sync.busy} onClick={() => void getNewest(snap.root)}>{t("Get newest")}</Button>}
      {snap.git.upstream && behind === 0 && <Button size="small" tone="quiet" icon={RefreshCw} disabled={sync.busy || sync.checking} onClick={() => void checkUpdates(snap.root, false)}>{t("Check for updates")}</Button>}
    </footer>
  );
}

/** The only thing allowed above the desk: what protects the person. One at a time, the rest on request. */
function Guard({ audit, snap }: { audit: Audit; snap: Snapshot }) {
  const [all, setAll] = useState(false);
  const dismiss = (key: string) => void act("dismiss", { key });
  const rows: ReactNode[] = [];
  const add = (k: string, title: string, text: ReactNode, actions: ReactNode) =>
    rows.push(
      <motion.li key={k} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring.quick}>
        <div><Crossed /><span className="grow"><b>{title}</b><span className="soft">{text}</span></span><span className="acts">{actions}</span></div>
      </motion.li>,
    );

  for (const g of snap.guards) add(g.path, g.what === "rules" ? t("Your red lines were changed outside the app") : t("The agent instructions in {path} were changed", { path: g.path }), t("Look at the difference and decide whether to keep it."), <Button size="small" tone="accent" onClick={() => set({ screen: "memory", memory: "rules" })}>{t("Review")}</Button>);
  for (const l of audit.leaks.slice(0, 3))
    add(l.key, t("A password or key is in the project's history"), t("{label} ({masked}) in {file}. Replace it with a new one, because old versions keep it.", { label: t(l.label), masked: l.masked, file: l.file }), <><Button size="small" onClick={() => dismiss(l.key)}>{t("I replaced it")}</Button><Button size="small" tone="quiet" onClick={() => dismiss(l.key)}>{t("It's not a real key")}</Button><CopyButton size="small" label={t("Get help")} text={() => call<string>("helper_prompt", { kind: "leak", detail: `${l.label} in ${l.file}, commit “${l.title}”`, lang: lang() })} /></>);
  for (const c of audit.crossings.slice(0, 3))
    add(c.key, t("A red line was crossed"), <><q>{c.rule.replace(/`/g, "")}</q> {t("“{title}” changed {files}.", { title: c.title, files: c.files.slice(0, 2).join(", ") + (c.files.length > 2 ? " " + t("and {n} more", { n: c.files.length - 2 }) : "") })}</>, <><Button size="small" onClick={() => dismiss(c.key)}>{t("That's fine")}</Button>{c.id && <Button size="small" tone="accent" onClick={() => open(c.id!)}>{t("Look")}</Button>}</>);
  if (!rows.length) return null;
  return (
    <section className="guard" aria-label={t("Worth a look")}>
      <ul><AnimatePresence initial={false}>{all ? rows : rows[0]}</AnimatePresence></ul>
      {rows.length > 1 && <button type="button" className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t("Show only the first") : t("And {n} more", { n: rows.length - 1 })}</button>}
    </section>
  );
}
