import { animate, AnimatePresence, motion, useReducedMotionConfig } from "motion/react";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, History, RefreshCw, Rocket, X } from "lucide-react";
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { call, isDesktop } from "../lib/api";
import { spring } from "../lib/motion";
import { act, complain, get, go, open, refresh, set, toast, useStore } from "../lib/store";
import { agentName, ago, nextTask, options, part, plan, plural, SIZE, steps, typeName, waiting } from "../lib/text";
import type { Audit, Entry, Snapshot } from "../lib/types";
import { Sides, Steps, WentWrong } from "../parts/Answer";
import { BlurText, SpotlightCard } from "../parts/Bits";
import { Inline, Markdown } from "../parts/Markdown";
import { Light } from "../parts/Light";
import { Picture, useProof } from "../parts/Proof";
import { inHistory, Ribbon, ripple } from "../parts/Ribbon";
import { SuggestionLine } from "../parts/Suggestion";
import { Button, CopyButton, IconButton, Tick, useKeys } from "../parts/ui";

type Pile = "check" | "decide" | "next";
const NAME: Record<Pile, string> = { check: "Check", decide: "Decide", next: "Next step" };

/**
 * One thing at a time. Whatever needs the person most stands on the stage, big
 * enough to be dealt with right there. The other two wait beside it.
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
  // The pile the person chose stays until it is empty.
  const on = piles[want].length ? want : ((["check", "decide", "next"] as const).find((p) => piles[p].length) ?? "next");
  const list = piles[on];
  const [held, setHeld] = useState<Entry | null>(null); // Keeps the answered card while it flies off.
  const e = held ?? list[Math.min(turn, list.length - 1)];
  useProof(piles.check[0]);
  useProof(piles.check[1]); // The next one must not arrive without its picture.

  // The room is lit by the picture on the stage, or else by the newest one.
  const lit = useProof(on === "check" && e?.proof.length ? e : snap.entries.find((x) => x.kind === "change" && x.proof.length), "first-image")?.[0];

  const last = snap.entries.find((x) => x.agent);
  const now = snap.state.sections.find((s) => s.title.toLowerCase() === "where we are")?.body.split("\n\n")[0] || snap.state.about;
  const page = useRef<HTMLDivElement>(null);
  const calm = useReducedMotionConfig();
  const pick = (p: Pile) => {
    setTurn(0);
    setWant(p);
    // In a small window the waiting cards lie below. Go up with the one that was picked.
    page.current?.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
  };

  const sideBranch = snap.git.branch && !["main", "master"].includes(snap.git.branch) ? snap.git.branch : null;
  const ahead = snap.git.ahead ?? 0;
  const unsentParts = [
    ahead > 0 ? `${plural(ahead, "change")} not sent to other computers yet` : "",
    sideBranch ? `Working on a side copy (${sideBranch})` : "",
  ].filter(Boolean);

  const [syncing, setSyncing] = useState(false);
  const doSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await call("git_sync", { path: snap.root });
      await refresh();
      toast("Notes synced with Git.", "ok");
    } catch (err) {
      complain(err);
    }
    setSyncing(false);
  };

  return (
    <div ref={page} className="page home" tabIndex={-1}>
      <div className="inner wide">
        <header className="hello">
          <div className="topline">
            <BlurText text="Where did we leave off?" className="title" />
            {snap.entries.some(inHistory) && <Button icon={History} title="Go back in time (T)" onClick={() => set({ travel: true })}>Go back in time</Button>}
          </div>
          <p><Inline text={now} />{last && <span> {agentName(last.agent)} was here {ago(last.created)}.</span>}</p>
          {unsentParts.length > 0 && (
            <div className="unsent-row">
              <span className="unsent-line">{unsentParts.join(" · ")}</span>
              {ahead > 0 && <Button size="small" icon={RefreshCw} disabled={syncing} onClick={() => void doSync()}>{syncing ? "Syncing…" : "Sync"}</Button>}
            </div>
          )}
          <AnimatePresence>
            {away.length > 0 && (
              <motion.div className="away" exit={{ opacity: 0, height: 0, marginTop: 0 }} transition={spring.quick}>
                <p><b>While you were away</b> {away.join(" ")}</p>
                <IconButton label="Hide" icon={X} size={15} onClick={() => set({ away: [] })} />
              </motion.div>
            )}
          </AnimatePresence>
        </header>
        {!snap.entries.length ? (
          <First />
        ) : (
          <Enter root={snap.root}>
            <Light url={lit?.url} />
            <div className="strip">
              {(["check", "decide", "next"] as const).filter((p) => p !== on).map((p) => <Waiting key={p} pile={p} list={piles[p]} pick={() => pick(p)} />)}
            </div>
            <Stage key={on} pile={on} e={e} snap={snap} at={Math.min(turn, list.length - 1)} of={list.length} flip={(d) => setTurn((t) => (Math.min(t, list.length - 1) + d + list.length) % list.length)} hold={setHeld} />
          </Enter>
        )}
        {snap.entries.length > 0 && <Ribbon snap={snap} ahead onPick={(x) => open(x.id)} />}
        {audit && <Worth audit={audit} snap={snap} />}
      </div>
    </div>
  );
}

const greeted = new Set<string>();
/** Opening a project: the stage rises into place, once. */
function Enter({ root, children }: { root: string; children: ReactNode }) {
  const [first] = useState(() => !greeted.has(root));
  useEffect(() => void greeted.add(root), []);
  return <motion.div className="stagewrap" initial={first ? { opacity: 0, y: 130, rotateX: -24, scale: 0.9, transformPerspective: 1100 } : false} animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }} transition={{ type: "spring", visualDuration: 0.62, bounce: 0.16, opacity: { duration: 0.3 } }}>{children}</motion.div>;
}

function Waiting({ pile, list, pick }: { pile: Pile; list: Entry[]; pick: () => void }) {
  const e = list[0];
  const shot = useProof(pile === "check" ? e : undefined)?.find((i) => i.kind === "image");
  if (!e) return <section className="thumb none" aria-label={NAME[pile]}><p>{pile === "check" ? "Nothing to check" : pile === "decide" ? "No open questions" : "Nothing planned"}</p></section>;
  return (
    <section className="thumb" aria-label={NAME[pile]}>
      <button type="button" onClick={pick}>
        <span className="tilt">
          {list.length > 1 && <i className="under" />}
          <motion.span className="face" layoutId={`pile-${pile}`} transition={spring.move} style={{ borderRadius: 14 }} />
          <span className="peek">{shot ? <motion.img layoutId={`pic-${e.id}`} transition={spring.move} style={{ borderRadius: 14 }} src={shot.url} alt="" decoding="sync" /> : <b>{e.title}</b>}</span>
        </span>
        <span className="name">{NAME[pile]}{list.length > 1 && <small>{list.length}</small>}</span>
      </button>
    </section>
  );
}

const into = { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2, delay: 0.12 } };

function Stage({ pile, e, snap, at, of, flip, hold }: { pile: Pile; e: Entry | undefined; snap: Snapshot; at: number; of: number; flip: (d: number) => void; hold: (e: Entry | null) => void }) {
  const ref = useRef<HTMLElement>(null);
  const [round, setRound] = useState(0);
  const [ticked, setTicked] = useState(false);
  const [failing, setFailing] = useState(false);
  const calm = useReducedMotionConfig();
  useEffect(() => setFailing(false), [e?.id]);

  /** The answered card shrinks into its own bar in the ribbon. */
  const leave = async () => {
    const el = ref.current;
    const bar = e && document.querySelector(`[data-bar="${CSS.escape(e.id)}"]`)?.getBoundingClientRect();
    if (!el || !bar || calm) return;
    const r = el.getBoundingClientRect();
    await animate(el, { x: bar.x + bar.width / 2 - (r.x + r.width / 2), y: bar.y + bar.height / 2 - (r.y + r.height / 2), scaleX: 0.02, scaleY: 0.06, opacity: [1, 1, 0.2] }, { duration: 0.38, ease: [0.5, 0, 0.75, 0.6] });
  };
  const works = async () => {
    if (!e || ticked) return;
    hold(e);
    setTicked(true);
    // The click counts at once. The tick gets a moment before the card travels.
    const [r] = await Promise.all([
      call<{ token: string }>("verdict", { path: get().snap?.root, id: e.id, works: true }).catch((x) => (toast(x.message, "bad"), null)),
      new Promise((d) => setTimeout(d, 560)),
    ]);
    if (r) {
      await leave();
      ripple(e.id);
    }
    await refresh();
    hold(null);
    setTicked(false);
    setRound((n) => n + 1);
    if (!r) return;
    toast("Great. It's part of your project now.", "ok", {
      undo: async () => {
        try {
          await call("take_back", { token: r.token });
          await refresh();
          toast("Taken back.", "plain");
        } catch (x) {
          toast(x instanceof Error ? x.message : (x as { message?: string })?.message ?? "Could not take that back.", "bad");
        }
      },
    });
  };
  const free = () => !document.querySelector("[aria-modal]");
  useKeys(pile === "check" && e ? { w: () => free() && !failing && void works(), d: () => free() && setFailing(true), Escape: () => free() && setFailing(false) } : {});

  return (
    <section ref={ref} key={round} className="stage" aria-label={NAME[pile]} data-from={e && `home-${e.id}`}>
      <motion.div className="face" layoutId={round ? undefined : `pile-${pile}`} initial={round ? { opacity: 0, scale: 0.95, y: 26 } : false} animate={{ opacity: 1, scale: 1, y: 0 }} transition={spring.move} style={{ borderRadius: 28 }} />
      {!e ? (
        <motion.div className="stage-in quiet" {...into}><Done snap={snap} /></motion.div>
      ) : (
        <motion.div key={e.id} className={`stage-in ${pile}`} {...(pile === "check" ? {} : into)}>
          {pile === "check" ? <CheckStage e={e} failing={failing} setFailing={setFailing} works={() => void works()} pager={<Pager name="Check" at={at} of={of} flip={flip} e={e} />} /> : pile === "decide" ? <DecideStage e={e} pager={<Pager name="Decide" at={at} of={of} flip={flip} e={e} />} /> : <NextStage e={e} snap={snap} pager={<Pager name="Next step" at={at} of={of} flip={flip} e={e} />} />}
        </motion.div>
      )}
      <AnimatePresence>{ticked && <motion.div className="ticked" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.12 }}><Tick size={104} /></motion.div>}</AnimatePresence>
    </section>
  );
}

function Pager({ name, at, of, flip, e }: { name: string; at: number; of: number; flip: (d: number) => void; e: Entry }) {
  return (
    <div className="pager">
      <span>{name}{e.claimed && ". A file says it works, you never confirmed it"}</span>
      {of > 1 && <span className="flip"><IconButton label="Previous" icon={ChevronLeft} size={16} onClick={() => flip(-1)} /><span>{at + 1} of {of}</span><IconButton label="Following" icon={ChevronRight} size={16} onClick={() => flip(1)} /></span>}
      <span className="grow" />
      <IconButton label="Open the full page" icon={ArrowUpRight} onClick={() => open(e.id, "home")} />
    </div>
  );
}

/** The picture leans towards the pointer, and the light follows. */
function lean(x: PointerEvent<HTMLElement>) {
  const el = x.currentTarget;
  const r = el.getBoundingClientRect();
  const [h, v] = [(x.clientX - r.x) / r.width, (x.clientY - r.y) / r.height];
  el.style.cssText = `--h:${(h * 2 - 1).toFixed(3)};--v:${(v * 2 - 1).toFixed(3)}`;
}

function CheckStage({ e, failing, setFailing, works, pager }: { e: Entry; failing: boolean; setFailing: (v: boolean) => void; works: () => void; pager: ReactNode }) {
  const proof = useProof(e);
  const shot = proof?.find((i) => i.kind === "image");
  const log = proof?.find((i) => i.kind === "text");
  return (
    <>
      {(shot || log || (!proof && e.proof.length > 0)) && (
        <button type="button" className="pane" aria-label="Open the proof" onPointerMove={lean} onPointerLeave={(x) => x.currentTarget.removeAttribute("style")} onClick={() => open(e.id, "home")}>
          {shot ? <Picture url={shot.url!} alt="Screenshot from the agent" id={`pic-${e.id}`} /> : log && <pre className="log mono">{log.text?.trim()}</pre>}
        </button>
      )}
      <div className="side">
        {pager}
        <div className="scroll">
          <AnimatePresence mode="popLayout" initial={false}>
            {failing ? (
              <motion.div key="f" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={spring.move}><WentWrong e={e} back={() => setFailing(false)} sent={() => setFailing(false)} /></motion.div>
            ) : (
              <motion.div key="c" initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={spring.move}>
                <h2>{e.title}</h2>
                <div className="soft"><Markdown text={part.what(e)} /></div>
                <Steps list={steps(part.check(e))} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {!failing && (
          <div className="acts">
            <Button size="big" onClick={() => setFailing(true)}>Doesn't work</Button>
            <Button size="big" tone="ok" icon={Check} onClick={works}>Works</Button>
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
    await new Promise((r) => setTimeout(r, 420));
    if (!(await act("decide", { id: e.id, choice: name }, `Decided: ${name}.`))) setChosen(null);
    else ripple(e.id);
  };
  return (
    <div className="side">
      {pager}
      <h2>{e.title}</h2>
      {part.why(e) && <div className="soft"><Markdown text={part.why(e)} /></div>}
      <div className="versus">
        {opts.slice(0, 3).map((o) => (
          <SpotlightCard key={o.name} className="option" data-on={chosen === o.name || undefined} style={{ opacity: chosen && chosen !== o.name ? 0.25 : 1, transform: chosen ? (chosen === o.name ? "scale(1.02)" : "scale(0.96)") : undefined, transition: "opacity 0.25s, transform 0.25s" }}>
            <h3>{o.name}</h3>
            <Sides o={o} />
            <span className="grow" />
            <Button aria-label={`Choose: ${o.name}`} icon={chosen === o.name ? Check : undefined} tone={chosen === o.name ? "accent" : ""} onClick={() => void choose(o.name)}>{chosen === o.name ? "Chosen" : "Choose this"}</Button>
          </SpotlightCard>
        ))}
      </div>
      <p className="hint">{part.advice(e) && <><b>{agentName(e.agent)} suggests</b> <Inline text={part.advice(e)} /> </>}<button type="button" className="link" onClick={() => open(e.id, "home")}>{opts.length > 3 ? `See all ${opts.length} options` : "Answer in your own words"}</button></p>
    </div>
  );
}

function NextStage({ e, snap, pager }: { e: Entry; snap: Snapshot; pager: ReactNode }) {
  const [prompt, setPrompt] = useState("");
  const [sent, setSent] = useState(0);
  const launchTool = useStore((s) => s.settings.launchTool);
  const load = () => call<string>("start_prompt", { path: snap.root, id: e.id });
  useEffect(() => void load().then(setPrompt, () => setPrompt("")), [e.id, snap.revision]);
  const launch = async () => {
    try {
      const text = await load();
      await navigator.clipboard.writeText(text).catch(() => {});
      await call("launch_agent", { path: snap.root, tool: launchTool });
      setSent((n) => n + 1);
      toast(`Copied prompt and opened ${launchTool}.`, "ok");
    } catch (err) {
      complain(err);
    }
  };
  return (
    <>
      <div className="pane paper" aria-hidden>
        <motion.div key={sent} initial={sent ? { y: 40, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={spring.move}><p>{prompt}</p></motion.div>
        <AnimatePresence>{sent > 0 && <motion.div key={`s${sent}`} className="lift" initial={{ y: 0, opacity: 1 }} animate={{ y: -220, opacity: 0, scale: 0.86 }} transition={{ duration: 0.4, ease: [0.4, 0, 0.7, 0.4] }}><p>{prompt}</p></motion.div>}</AnimatePresence>
      </div>
      <div className="side">
        {pager}
        <div className="scroll">
          <h2>{e.title}</h2>
          <div className="soft"><Markdown text={part.done(e)} /></div>
          <p className="facts">{[part.wrong(e) && "Second try", SIZE[e.size || "M"], typeName(e.type)].filter(Boolean).join(", ")}</p>
          {part.wrong(e) && <div className="slip"><Markdown text={part.wrong(e)} /></div>}
          <SuggestionLine task={e} />
        </div>
        <div className="acts one">
          <CopyButton size="big" label="Copy start prompt" text={() => load().catch((x) => (toast(x.message, "bad"), ""))} onDone={() => (setSent((n) => n + 1), toast("Paste it into your agent.", "plain"))} />
          {isDesktop && launchTool && <Button size="big" icon={Rocket} onClick={() => void launch()}>Open {launchTool}</Button>}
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
      {shots.length > 0 && <button type="button" className="fan" aria-label="Look back at what was built" onClick={() => set({ travel: true })}>{shots.reverse().map((x, i) => <Snap key={x.id} e={x} i={i - (shots.length - 1) / 2} />)}</button>}
      <h2>{doing ? "Nothing for you right now" : "You're all caught up"}</h2>
      <p className="soft">{doing ? `${agentName(doing.agent)} is working on “${doing.title}”. It appears here when it's ready to try.` : "Everything is checked and decided. What should happen next?"}</p>
      <Button size="big" tone="accent" onClick={() => go("roadmap")}>Plan a task</Button>
    </>
  );
}

/** One of the last pictures, held like a card in a hand. */
function Snap({ e, i }: { e: Entry; i: number }) {
  const shot = useProof(e, "first-image")?.[0];
  if (!shot) return null;
  return <motion.img src={shot.url} alt="" decoding="sync" style={{ "--i": i } as React.CSSProperties} initial={{ opacity: 0, y: 90 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring.pop, delay: 0.1 + (i + 2) * 0.06 }} />;
}

function First() {
  return (
    <motion.section className="stage" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={spring.move}>
      <div className="face" style={{ borderRadius: 28 }} />
      <div className="stage-in quiet">
        <h2>Let your agent look around first</h2>
        <p className="soft">Paste this request into Claude Code, Codex or Antigravity, opened in this project. It describes the project here in plain words and suggests what to do next.</p>
        <CopyButton size="big" label="Copy the first request" text={() => call<string>("helper_prompt", { kind: "first", detail: "" })} />
      </div>
    </motion.section>
  );
}

/** Only warnings that protect you stay on Home; non-protective reminders live in History. */
function Worth({ audit, snap }: { audit: Audit; snap: Snapshot }) {
  const dismiss = (key: string) => void act("dismiss", { key });
  const rows: ReactNode[] = [];
  const add = (k: string, title: string, text: ReactNode, actions: ReactNode, bad = false) =>
    rows.push(
      <motion.li key={k} className={bad ? "bad" : ""} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring.quick}>
        <div><span className="grow"><b>{title}</b><span className="soft">{text}</span></span><span className="acts">{actions}</span></div>
      </motion.li>,
    );

  for (const g of snap.guards) add(g.path, g.what === "rules" ? "Your red lines were changed outside the app" : `The agent instructions in ${g.path} were changed`, "Look at the difference and decide whether to keep it.", <Button size="small" tone="accent" onClick={() => set({ screen: "memory", memory: "rules" })}>Review</Button>, true);
  for (const l of audit.leaks.slice(0, 3))
    add(l.key, "A password or key is in the project's history", `${l.label} (${l.masked}) in ${l.file}. Replace it with a new one, because old versions keep it.`, <><Button size="small" onClick={() => dismiss(l.key)}>I replaced it</Button><CopyButton size="small" label="Get help" text={() => call<string>("helper_prompt", { kind: "leak", detail: `${l.label} in ${l.file}, commit “${l.title}”` })} /></>, true);
  for (const c of audit.crossings.slice(0, 3))
    add(c.key, "A red line was crossed", <>“{c.title}” changed {c.files.slice(0, 2).join(", ")}{c.files.length > 2 && ` and ${c.files.length - 2} more`}. Your rule: {c.rule.replace(/`/g, "")}</>, <><Button size="small" onClick={() => dismiss(c.key)}>That's fine</Button>{c.id && <Button size="small" tone="accent" onClick={() => open(c.id!)}>Look</Button>}</>, true);
  if (!rows.length) return null;
  return (
    <section className="worth">
      <h2>Worth a look</h2>
      <ul><AnimatePresence initial={false}>{rows}</AnimatePresence></ul>
    </section>
  );
}
