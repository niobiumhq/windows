import { animate, AnimatePresence, motion, usePresence, useReducedMotionConfig } from "motion/react";
import { Check, ChevronLeft, Ellipsis } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { call } from "../lib/api";
import { arrive, radius, spring } from "../lib/motion";
import { act, entry as find, get, open, set, useStore, remove } from "../lib/store";
import { agentName, ago, areaBadges, KIND, options, part, SIZE, steps, TYPES, typeName, waiting, builtText } from "../lib/text";
import type { Entry } from "../lib/types";
import { fromCore, lang, msg, t } from "../lib/i18n";
import { clearSteps, Sides, Steps, WentWrong } from "../parts/Answer";
import { Markdown } from "../parts/Markdown";
import { Proof } from "../parts/Proof";
import { SuggestionLine } from "../parts/Suggestion";
import { UndoPanel } from "../parts/Undo";
import { Button, CopyButton, Fold, IconButton, Later, Mark, Menu, Segmented, Status, Tick, useDialog, useKeys } from "../parts/ui";

const close = () => set({ detail: null });

export function Detail() {
  const detail = useStore((s) => s.detail);
  const e = useStore((s) => (s.detail ? find(s.snap, s.detail.id) : undefined));
  // The entry can vanish while open, for example after removing it.
  useEffect(() => {
    if (detail && !e) close();
  }, [detail, e]);
  // Each opening is a new page. One still closing would stay invisible if it were used again.
  const turn = useRef(0);
  const was = useRef(false);
  const is = !!(detail && e);
  if (is && !was.current) turn.current++;
  was.current = is;
  return <AnimatePresence>{detail && e && <FullPage key={turn.current} e={e} from={detail.from} fails={detail.intent === "fails"} />}</AnimatePresence>;
}

const RADIUS: Record<string, number> = { home: radius[5], line: radius[1] };

/**
 * The page grows out of the thing that was clicked and goes back into it, so
 * you always know where you came from.
 */
function FullPage({ e, from, fails }: { e: Entry; from: string; fails: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  const night = from === "travel";
  const first = useRef(e.id);
  const [here, gone] = usePresence();
  const calm = useReducedMotionConfig();
  const screen = useStore((s) => s.screen);
  useDialog(ref, close);

  const source = () => document.querySelector<HTMLElement>(`[data-from="${CSS.escape(`${from}-${first.current}`)}"]`);
  /** Where something behind this page is, once the app is back at its resting place. */
  const rest = (el: Element) => {
    const app = document.querySelector<HTMLElement>(".app")!;
    if (!app.contains(el)) return el.getBoundingClientRect();
    const box = app.getBoundingClientRect();
    const k = box.width / app.offsetWidth;
    const r = el.getBoundingClientRect();
    return { left: (r.x - box.x) / k, top: (r.y - box.y) / k, width: r.width / k, height: r.height / k };
  };
  /** The screenshot travels between the card and the page, so the eye never loses it. */
  const fly = async (home: boolean) => {
    const el = ref.current!;
    const small = source()?.querySelector<HTMLImageElement>("img.shot");
    const big = el.querySelector<HTMLImageElement>("img.shot");
    if (!small || !big || small.src !== big.src || el.scrollTop > 0 || inside.current!.querySelector(".full-page")!.scrollTop > 0) return;
    const ghost = big.cloneNode() as HTMLImageElement;
    ghost.removeAttribute("style");
    ghost.className = "ghost";
    const a = rest(small);
    Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, opacity: home ? "0" : "1" });
    big.closest<HTMLElement>(".picture")!.dataset.away = "";
    el.append(ghost);
    await big.decode().catch(() => {});
    let [x, y] = [0, 0];
    for (let n: HTMLElement | null = big; n && n !== el; n = n.offsetParent as HTMLElement | null) (x += n.offsetLeft), (y += n.offsetTop);
    const b = { left: x, top: y, width: big.offsetWidth, height: big.offsetHeight };
    ghost.style.opacity = "1";
    const px = (k: keyof typeof a) => (home ? [`${b[k]}px`, `${a[k]}px`] : [`${a[k]}px`, `${b[k]}px`]);
    await animate(ghost, { left: px("left"), top: px("top"), width: px("width"), height: px("height") }, home ? spring.close : spring.open);
    if (home) return;
    delete big.closest<HTMLElement>(".picture")!.dataset.away;
    ghost.remove();
  };

  /** Where the source is now, as a cut-out of this page. */
  const cut = () => {
    const src = source();
    if (!src) return null;
    const r = rest(src);
    if (r.top + r.height < 0 || r.top > innerHeight) return null;
    return `inset(${[r.top, innerWidth - r.left - r.width, innerHeight - r.top - r.height, r.left].map((v) => `${v.toFixed(1)}px`).join(" ")} round ${RADIUS[from] ?? radius[3]}px)`;
  };
  useLayoutEffect(() => {
    const el = ref.current!;
    const start = calm ? null : cut();
    if (!start) return void animate(el, { opacity: [0, 1], ...(calm ? {} : { scale: [0.96, 1] }) }, calm ? { duration: 0.15 } : spring.open);
    const a = animate(el, { clipPath: [start, "inset(0px 0px 0px 0px round 0px)"] }, spring.open);
    void animate(el, { opacity: [0, 1] }, { duration: 0.09 });
    void animate(inside.current!, { opacity: [0, 1] }, { duration: 0.14 });
    void fly(false);
    void a.then(() => (el.style.clipPath = ""));
  }, []);
  useEffect(() => {
    if (here) return;
    const el = ref.current!;
    const end = calm ? null : cut();
    if (!end) return void animate(el, { opacity: 0, ...(calm ? {} : { scale: 0.97 }) }, { duration: 0.16 }).then(gone);
    void fly(true);
    void animate(inside.current!, { opacity: 0 }, { duration: 0.16 });
    void animate(el, { clipPath: ["inset(0px 0px 0px 0px round 0px)", end] }, spring.close);
    void animate(el, { opacity: 0 }, { duration: 0.1, delay: 0.24 }).then(gone);
  }, [here]);

  const back = t({ home: msg("Home"), timeline: msg("History"), roadmap: msg("Plan"), memory: msg("Memory"), files: msg("Files"), share: msg("Share"), settings: msg("Settings") }[screen]);
  return (
    <>
      <motion.div className="full-backdrop" initial={{ opacity: 0 }} animate={{ opacity: here ? 1 : 0 }} transition={spring.quick} aria-hidden />
      <div ref={ref} className={`full ${night ? "night" : ""}`} role="dialog" aria-modal={here || undefined} inert={!here} aria-hidden={!here || undefined} aria-label={e.title} tabIndex={-1} style={here ? undefined : { pointerEvents: "none" }}>
        <div ref={inside} className="full-in">
          <header className="topbar">
            <Button tone="quiet" icon={ChevronLeft} aria-label={t("Close")} title={`${night ? t("Back") : t("Back to {place}", { place: back })} (Esc)`} onClick={close}>{night ? t("Back") : back}</Button>
            <span className="grow" />
            <More e={e} />
          </header>
          <div key={e.id} className="full-page">
            <div className="full-body">
              {e.kind === "change" ? <Change e={e} fails={fails} /> : e.kind === "decision" ? <Decision e={e} /> : e.kind === "task" ? <Task e={e} /> : <Plain e={e} />}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function More({ e }: { e: Entry }) {
  return (
    <Menu label={t("More")} style={{ right: 0, top: 40, width: 232, transformOrigin: "100% 0" }} button={(p) => <IconButton label={t("More")} icon={Ellipsis} {...p} />}>
      {e.kind === "change" && !waiting(e) && e.status !== "undone" && <button type="button" onClick={() => void act("recheck", { id: e.id }, t("Back on your list to check."))}>{t("Check it again")}</button>}
      <button type="button" className="bad" onClick={() => remove(e, t("Removed from the notes. Your code wasn't touched."))}>{t("Remove from the notes")}</button>
    </Menu>
  );
}

const Sect = ({ title, children, i = 0 }: { title: string; children: ReactNode; i?: number }) => (
  <motion.section className="sect" {...arrive(i)}><h3>{title}</h3>{children}</motion.section>
);

function Head({ e, children }: { e: Entry; children?: ReactNode }) {
  const stale = useStore((s) => !!s.audit?.stale.some((x) => x.id === e.id));
  const areas = e.kind === "change" ? areaBadges(e.files) : [];
  return (
    <header className="full-head">
      <p className="state"><Mark e={e} stale={stale} /><Status entry={e} stale={stale} /></p>
      {children ?? <h2 className="huge">{e.title}</h2>}
      {e.kind === "decision" && e.status === "decided" && <p className="soft">{builtText(e, get().snap?.entries ?? [])}</p>}
      <p className="soft">{e.kind === "note" ? `${t("You")}, ${ago(e.created)}` : e.agent ? `${agentName(e.agent)}, ${ago(e.created)}` : t("Added {when}", { when: ago(e.created) })}</p>
      {areas.length > 0 && (
        <div className="area-badges" aria-label={t("Areas touched")}>
          {areas.map((a) => <span key={a} className="area-badge">{t(a)}</span>)}
        </div>
      )}
      {e.problem && <p className="slip wait">{fromCore(e.problem)}</p>}
      {!!e.secrets?.length && (
        <div className="slip bad">
          <p><b>{t("This entry seems to contain a password or key")}</b> ({e.secrets[0].masked}). {t("Hide it here, then replace it with a new one at its service, because it may remain in the project's history.")}</p>
          <Button tone="bad" size="small" onClick={() => void act("hide_secret", { id: e.id }, t("Hidden. Now replace the key with a new one."))}>{t("Hide it")}</Button>
        </div>
      )}
    </header>
  );
}

/** "Explain me": the plain version, or a request for one. */
export function Explain({ e }: { e: Entry }) {
  const [on, setOn] = useState(false);
  const text = part.plain(e);
  return (
    <div className="explain">
      <button type="button" className="link" aria-expanded={on} onClick={() => setOn(!on)}>{on ? t("Hide the explanation") : t("Explain in plain words")}</button>
      <Fold open={on}>
        <div className="told">
          {text ? <Markdown text={text} explain /> : <><p>{t("The agent didn't add a plain explanation. Paste this request into your agent and it will appear here.")}</p><CopyButton size="small" tone="" label={t("Copy the request")} text={() => call<string>("helper_prompt", { kind: "explain", detail: e.path, lang: lang() })} /></>}
        </div>
      </Fold>
    </div>
  );
}

const Bar = ({ children }: { children: ReactNode }) => <motion.div className="dock glass" initial={{ opacity: 0, y: 48, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%" }} transition={{ ...spring.move, delay: 0.12 }}>{children}</motion.div>;

function Change({ e, fails }: { e: Entry; fails: boolean }) {
  const [failing, setFailing] = useState(fails);
  const [ticked, setTicked] = useState(false);
  const list = steps(part.check(e));
  const wrong = useRef<HTMLDivElement>(null);
  const isWaiting = waiting(e);
  const works = async () => {
    if (ticked) return;
    setTicked(true);
    await new Promise((r) => setTimeout(r, 480));
    if (await act("verdict", { id: e.id, works: true }, t("Great. It's part of your project now."))) (clearSteps(e.id), close());
    else setTicked(false);
  };
  useEffect(() => {
    if (failing) wrong.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [failing]);
  useKeys(isWaiting && !failing ? { w: () => document.querySelector<HTMLButtonElement>(".dock .btn.ok")?.focus(), d: () => setFailing(true) } : {});
  const task = find(get().snap, e.task);
  const later = useStore((s) => s.audit?.stale.find((x) => x.id === e.id));
  return (
    <>
      <Head e={e} />
      {e.claimed && <p className="slip wait">{t("A file says this works, but you never confirmed it here. Try it yourself before you rely on it.")}</p>}
      {later && (
        <div className="slip wait after">
          <Later />
          <p className="grow"><b>{t("Tested, then changed")}.</b> {later.by.length > 1 ? t("It worked when you tried it. After that, “{title}” and {n} more changed the same files.", { title: later.by[0], n: later.by.length - 1 }) : t("It worked when you tried it. After that, “{title}” changed the same files.", { title: later.by[0] })}</p>
          <div className="acts">
            <Button size="small" onClick={() => void act("recheck", { id: e.id }, t("Back on your list to check."))}>{t("Check again")}</Button>
            <Button size="small" tone="accent" onClick={() => void act("still_works", { id: e.id }, t("Good. It counts as tested again."))}>{t("Still works")}</Button>
          </div>
        </div>
      )}
      <div className="what">
        {part.what(e) && <motion.div className="lead" {...arrive(1)}><Markdown text={part.what(e)} /></motion.div>}
        <motion.div {...arrive(1)}><Explain e={e} /></motion.div>
      </div>
      <motion.div {...arrive(2)}><Proof entry={e} editable /></motion.div>
      <div className="cols">
        <div>
          <div ref={wrong}>
            {failing ? (
              <motion.div className="sect" {...arrive(0)}><WentWrong e={e} back={() => setFailing(false)} sent={() => setFailing(false)} /></motion.div>
            ) : (
              <Sect title={t("How to check it")} i={3}>{isWaiting ? <Steps id={e.id} list={list} /> : list.length ? <Markdown text={part.check(e)} /> : <p className="soft">{t("The agent left no steps.")}</p>}</Sect>
            )}
          </div>
        </div>
        <aside>
          {part.why(e) && <Sect title={t("Why")} i={3}><Markdown text={part.why(e)} /></Sect>}
          {task && <Sect title={t("Part of")} i={4}><Linked e={task} /></Sect>}
          <Sect title={e.status === "undone" ? t("Changed your mind?") : t("Don't want it?")} i={4}><UndoPanel entry={e} onDone={close} /></Sect>
        </aside>
      </div>
      {isWaiting && !failing && (
        <Bar>
          <Button size="big" tone="quiet" onClick={() => setFailing(true)}>{t("Doesn't work")}</Button>
          <Button size="big" tone="ok" icon={Check} onClick={() => void works()}>{t("Works")}</Button>
        </Bar>
      )}
      <AnimatePresence>{ticked && <motion.div className="ticked" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Tick size={96} /></motion.div>}</AnimatePresence>
    </>
  );
}

export function Linked({ e }: { e: Entry }) {
  return (
    <button type="button" className="linked" onClick={() => open(e.id)}>
      <Mark e={e} />
      <span className="grow"><b>{e.title}</b><small>{t(KIND[e.kind])}, {ago(e.created)}</small></span>
    </button>
  );
}

function Decision({ e }: { e: Entry }) {
  const opts = options(e);
  const isOpen = e.status === "open";
  const [pick, setPick] = useState(e.fields.choice ?? "");
  const [own, setOwn] = useState("");
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = !isOpen && e.fields.choice && !opts.some((o) => o.name === e.fields.choice);
  const decide = async () => {
    setBusy(true);
    const r = await act("decide", { id: e.id, choice: pick === "own" ? own : pick, why }, t("Decided. Every agent follows it from now on."));
    setBusy(false);
    if (r) close();
  };
  return (
    <>
      <Head e={e} />
      {part.why(e) && <motion.div className="lead" {...arrive(1)}><Markdown text={part.why(e)} /></motion.div>}
      <motion.div {...arrive(1)}><Explain e={e} /></motion.div>
      <motion.div className="versus" role={isOpen ? "radiogroup" : undefined} aria-label={isOpen ? t("Your options") : undefined} {...arrive(2)}>
        {opts.map((o) => {
          const on = pick === o.name;
          return isOpen ? (
            <button key={o.name} type="button" role="radio" aria-checked={on} className="option" data-on={on || undefined} onClick={() => setPick(o.name)}>
              <span className="ring">{on && <motion.span initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={spring.pop}><Check size={14} strokeWidth={3} aria-hidden /></motion.span>}</span>
              <h3>{o.name}</h3>
              <Sides o={o} />
            </button>
          ) : (
            <div key={o.name} className="option" data-on={on || undefined} data-lost={(!on && !!e.fields.choice) || undefined}>
              <span className="ring">{on && <Check size={14} strokeWidth={3} aria-label={t("Chosen")} />}</span>
              <h3>{o.name}</h3>
              <Sides o={o} />
            </div>
          );
        })}
        {isOpen && (
          <div className="option own" data-on={pick === "own" || undefined}>
            <button type="button" role="radio" aria-checked={pick === "own"} aria-label={t("Something else")} className="ring" onClick={() => setPick("own")}>{pick === "own" && <Check size={14} strokeWidth={3} aria-hidden />}</button>
            <textarea rows={3} placeholder={t("Or something else, in your own words")} aria-label={t("Your own answer")} value={own} onFocus={() => setPick("own")} onChange={(x) => setOwn(x.target.value)} />
          </div>
        )}
        {mine && <div className="option" data-on><span className="ring"><Check size={14} strokeWidth={3} aria-label={t("Chosen")} /></span><h3>{e.fields.choice}</h3></div>}
      </motion.div>
      <div className="cols">
        <div>
          {part.advice(e) && <Sect title={t("What {agent} suggests", { agent: agentName(e.agent) })} i={3}><Markdown text={part.advice(e)} /></Sect>}
          {part.chosen(e) && <Sect title={t("Why this one")} i={3}><Markdown text={part.chosen(e)} /></Sect>}
          {isOpen && <Sect title={t("Your reason")} i={4}><input className="field" aria-label={t("Your reason")} placeholder={t("Optional. It helps future you, and every agent.")} value={why} onChange={(x) => setWhy(x.target.value)} /></Sect>}
        </div>
        {e.files.length > 0 && <aside><Sect title={t("Files it shaped")} i={4}><ul className="names mono">{e.files.map((f) => <li key={f}>{f}</li>)}</ul></Sect></aside>}
      </div>
      <Bar>
        {isOpen ? <Button size="big" tone="accent" disabled={busy || !pick || (pick === "own" && !own.trim())} onClick={() => void decide()}>{t("Decide")}</Button> : <Button size="big" tone="quiet" onClick={() => void act("reopen_decision", { id: e.id }, t("The question is open again."))}>{t("Think again")}</Button>}
      </Bar>
    </>
  );
}

function Task({ e }: { e: Entry }) {
  const snap = get().snap!;
  const changes = snap.entries.filter((x) => x.kind === "change" && x.task === e.id);
  const attempts = snap.entries.filter((x) => x.kind === "attempt" && x.task === e.id);
  const wrong = part.wrong(e);
  const [title, setTitle] = useState(e.title);
  const save = () => title.trim() && title.trim() !== e.title && void act("edit_task", { id: e.id, title });
  return (
    <>
      <Head e={e}>
        <h2 className="sr">{e.title}</h2>
        <textarea rows={1} aria-label={t("Task name")} className="huge" value={title} onChange={(x) => setTitle(x.target.value.replace(/\n/g, " "))} onBlur={save} onKeyDown={(x) => x.key === "Enter" && (x.preventDefault(), x.currentTarget.blur())} />
      </Head>
      {e.claimed && <p className="slip wait">{t("A file says this is done, but you never confirmed it here. Check it yourself before you rely on it.")}</p>}
      <div className="cols">
        <div>
          {wrong && <Sect title={t("What went wrong last time")} i={1}><div className="slip bad"><Markdown text={wrong} /></div></Sect>}
          {part.done(e) && <Sect title={t("Done when")} i={2}><div className="lead"><Markdown text={part.done(e)} /></div></Sect>}
          {changes.length > 0 && <Sect title={t("What was built for it")} i={3}>{changes.map((c) => <Linked key={c.id} e={c} />)}</Sect>}
          {attempts.length > 0 && <Sect title={t("Already tried")} i={4}>{attempts.map((c) => <Linked key={c.id} e={c} />)}</Sect>}
        </div>
        <aside>
          <Sect title={t("How big is it?")} i={2}><Segmented label={t("Size")} value={(e.size || "M") as "S" | "M" | "L"} onChange={(size) => void act("edit_task", { id: e.id, size })} options={(["S", "M", "L"] as const).map((s) => ({ value: s, label: t(SIZE[s]) }))} /></Sect>
          <Sect title={t("What kind of work?")} i={3}><Kinds value={e.type} onChange={(type) => void act("edit_task", { id: e.id, type })} /></Sect>
          {e.status === "todo" && <Sect title={t("Who could do it?")} i={4}><SuggestionLine task={e} full /></Sect>}
        </aside>
      </div>
      <Bar>
        {e.status !== "done" || e.claimed ? (
          <>
            <Button size="big" tone="quiet" onClick={() => void act("edit_task", { id: e.id, status: "done" }, t("Marked as done.")).then((r) => r && close())}>{t("It's done")}</Button>
            <CopyButton size="big" label={t("Copy start prompt")} text={() => call<string>("start_prompt", { path: snap.root, id: e.id, lang: lang() })} />
          </>
        ) : (
          <Button size="big" tone="quiet" onClick={() => void act("edit_task", { id: e.id, status: "todo" }, t("Back in the plan."))}>{t("Not done after all")}</Button>
        )}
      </Bar>
    </>
  );
}

export function Kinds({ value, onChange }: { value: string; onChange: (t: string) => void }) {
  return <div className="picks" role="group" aria-label={t("Kind of work")}>{TYPES.map((x) => <button key={x} type="button" className="pick" aria-pressed={value === x} onClick={() => onChange(x)}>{typeName(x)}</button>)}</div>;
}

function Plain({ e }: { e: Entry }) {
  const answer = find(get().snap, e.fields.answer ?? "") ?? find(get().snap, e.fields.change ?? "");
  const shown = e.sections.filter((s) => s.body !== part.plain(e) || !s.title);
  return (
    <>
      <Head e={e} />
      <div className="cols">
        <div>
          {shown.map((s, i) => (s.title ? <Sect key={i} title={t(s.title)} i={i + 1}><Markdown text={s.body} explain={e.kind === "attempt"} /></Sect> : s.body.trim() !== e.title && <motion.div key={i} className="lead" {...arrive(1)}><Markdown text={s.body} /></motion.div>))}
          {part.plain(e) && <motion.div {...arrive(4)}><Explain e={e} /></motion.div>}
        </div>
        {answer && <aside><Sect title={e.kind === "note" ? t("Answered by") : t("Came from")} i={3}><Linked e={answer} /></Sect></aside>}
      </div>
    </>
  );
}
