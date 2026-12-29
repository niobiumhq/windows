import { AnimatePresence, animate, motion, useReducedMotionConfig } from "motion/react";
import { ArrowRight, Check, Copy, Minus, Plus, RotateCcw } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { spring } from "../../../ui/src/lib/motion";
import { file } from "../links";
import type { Text } from "../text/type";
import { markOf } from "../marks";
import { Button, Caption, Logo, Mark } from "./ui";

type Pile = "check" | "decide" | "next";
type Answer = "works" | "fails";
const PICTURES = ["night.png", "weekly.png"];

/** The project so far, as the app draws it. The last three wait for the visitor. */
const LINE = ["gem", "bar ok", "drop", "bar ok", "drop", "bar ok", "gem", "bar", "bar", "now", "ahead", "ahead", "ahead"];
const TALL = [0, 0.62, 0.4, 0.36, 0.36, 0.36, 0, 0.36, 0.62];
const [QUESTION, FIRST] = [6, 7];

/** The app's desk, small and real: answers land on the line below it. */
export function Desk({ t, onMood }: { t: Text["desk"]; onMood: (done: boolean) => void }) {
  const [pile, setPile] = useState<Pile>("check");
  const [answers, setAnswers] = useState<Partial<Record<number, Answer>>>({});
  const [choice, setChoice] = useState<number | null>(null);
  const [failing, setFailing] = useState(false);
  const [ticked, setTicked] = useState(false);
  const [said, setSaid] = useState("");
  const calm = useReducedMotionConfig();
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const waiting = [0, 1].filter((i) => !answers[i]);
  const now = waiting[0];
  const done = !waiting.length && choice !== null;
  useEffect(() => onMood(done), [done, onMood]);

  const pause = (ms: number) => new Promise((go) => setTimeout(go, calm ? 0 : ms));
  const settle = (i: number, a: Answer) => {
    setAnswers((all) => ({ ...all, [i]: a }));
    setFailing(false);
    setSaid(a === "works" ? t.saved : t.sent);
  };
  const works = async () => {
    if (busy.current || now === undefined) return;
    busy.current = true;
    setTicked(true);
    await pause(420);
    if (!calm) await spark(stage.current?.querySelector(".tick"), track.current?.children[FIRST + now]);
    settle(now, "works");
    setTicked(false);
    busy.current = false;
  };
  const again = () => {
    setAnswers({});
    setChoice(null);
    setPile("check");
    setSaid("");
  };

  const cell = (kind: string, i: number) => {
    if (i === QUESTION) return choice === null ? "gem turn" : "gem";
    if (i < FIRST || i > FIRST + 1) return kind;
    const a = answers[i - FIRST];
    return a === "works" ? "bar ok landed" : a === "fails" ? "drop" : "bar turn";
  };
  const signals: { id: Pile; n: number; name: string; text: string }[] = [
    { id: "check", n: waiting.length, name: t.check, text: now === undefined ? t.nothing : t.checks[now].title },
    { id: "decide", n: choice === null ? 1 : 0, name: t.decide, text: choice === null ? t.decision.title : t.answered },
    { id: "next", n: 1, name: t.next, text: t.task.title },
  ];
  const view = pile === "check" ? (now === undefined ? "caught" : failing ? `wrong-${now}` : `check-${now}`) : pile;

  return (
    <section className="demo" aria-label={t.label}>
      <div className="window">
      <div className="desk" data-won={ticked || undefined}>
        <Caption><Logo size={16} />Bean Garden</Caption>
        <div className="signals" role="tablist" aria-label={t.label}>
          {signals.map((s) => (
            <button key={s.id} type="button" role="tab" id={`tab-${s.id}`} aria-controls="stage" aria-selected={pile === s.id} className="signal" onClick={() => (setPile(s.id), setFailing(false))}>
              {pile === s.id && <motion.i layoutId="lit" transition={spring.move} />}
              <span className="n" data-none={!s.n || undefined}>{s.id === "next" ? <ArrowRight size={24} strokeWidth={1.75} aria-hidden /> : s.n}</span>
              <span className="grow"><b>{s.name}</b><small>{s.text}</small></span>
            </button>
          ))}
        </div>
        <div className="stage" ref={stage} id="stage" role="tabpanel" aria-labelledby={`tab-${pile}`}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={view} className="stage-in" initial={{ opacity: 0, x: view.startsWith("wrong") ? 32 : 0 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={spring.move}>
              {view === "caught" ? (
                <div className="caught">
                  <h2>{t.caught}</h2>
                  <p>{t.caughtHint}</p>
                  <Button icon={RotateCcw} onClick={again}>{t.again}</Button>
                </div>
              ) : pile === "check" ? (
                <>
                  <Shot src={PICTURES[now]} alt={t.picture} />
                  <div className="side">
                    {failing ? <Wrong t={t} back={() => setFailing(false)} send={() => settle(now, "fails")} /> : <Checking t={t} c={t.checks[now]} works={() => void works()} fails={() => setFailing(true)} />}
                  </div>
                </>
              ) : pile === "decide" ? (
                <Decision t={t} choice={choice} choose={setChoice} />
              ) : (
                <Next t={t} />
              )}
            </motion.div>
          </AnimatePresence>
          <AnimatePresence>
            {ticked && (
              <motion.div className="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.quick}>
                <Tick />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      </div>
      <div className="thread" aria-hidden>
        <div className="track" ref={track}>
          {LINE.map((kind, i) => (
            <i key={i} className={cell(kind, i)} style={{ "--i": i, "--h": TALL[i] } as CSSProperties}><s /></i>
          ))}
        </div>
        <p className="ends"><span>{t.since}</span><span className="at-now">{t.now}</span><span>{t.planned}</span></p>
      </div>
      <p className="sr" role="status">{said}</p>
    </section>
  );
}

function Shot({ src, alt }: { src: string; alt: string }) {
  const url = file(`garden/${src}`);
  return (
    <div className="pane">
      <img className="haze" src={url} alt="" aria-hidden />
      <img className="shot" src={url} alt={alt} width={840} height={560} />
    </div>
  );
}

function Checking({ t, c, works, fails }: { t: Text["desk"]; c: Text["desk"]["checks"][number]; works: () => void; fails: () => void }) {
  return (
    <>
      <p className="who"><Mark name={markOf(c.who)} />{c.who}</p>
      <h2>{c.title}</h2>
      <p className="soft">{c.what}</p>
      <ol className="steps">{c.steps.map((s, i) => <li key={s}><span className="n">{i + 1}</span>{s}</li>)}</ol>
      <div className="acts">
        <Button big onClick={fails}>{t.fails}</Button>
        <Button big tone="ok" icon={Check} onClick={works}>{t.works}</Button>
      </div>
    </>
  );
}

function Wrong({ t, back, send }: { t: Text["desk"]; back: () => void; send: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  return (
    <>
      <h2>{t.wrong}</h2>
      <p className="soft">{t.wrongHint}</p>
      <div className="chips">{t.reasons.map((r) => <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)}>{r}</button>)}</div>
      <div className="acts">
        <Button big onClick={back}>{t.back}</Button>
        <Button big tone="accent" disabled={!reason} onClick={send}>{t.send}</Button>
      </div>
    </>
  );
}

function Decision({ t, choice, choose }: { t: Text["desk"]; choice: number | null; choose: (i: number) => void }) {
  const d = t.decision;
  return (
    <div className="side">
      <p className="who"><Mark name={markOf(d.who)} />{d.who}</p>
      <h2>{d.title}</h2>
      <p className="soft">{d.why}</p>
      <div className="versus">
        {d.options.map((o, i) => (
          <motion.div key={o.name} className="option" data-on={choice === i || undefined} initial={false} animate={{ opacity: choice === null || choice === i ? 1 : 0.4 }} transition={spring.quick}>
            <h3>{o.name}</h3>
            <p><Plus size={16} strokeWidth={1.75} aria-hidden />{o.good}</p>
            <p><Minus size={16} strokeWidth={1.75} aria-hidden />{o.bad}</p>
            <Button tone={choice === i ? "accent" : ""} icon={choice === i ? Check : undefined} aria-label={`${choice === i ? d.chosen : d.choose}: ${o.name}`} onClick={() => choose(i)}>{choice === i ? d.chosen : d.choose}</Button>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function Next({ t }: { t: Text["desk"] }) {
  const [copied, setCopied] = useState(0);
  useEffect(() => {
    if (!copied) return;
    const back = setTimeout(() => setCopied(0), 2200);
    return () => clearTimeout(back);
  }, [copied]);
  const copy = () => navigator.clipboard.writeText(t.task.prompt).then(() => setCopied((n) => n + 1), () => {});
  return (
    <>
      <div className="pane paper"><p>{t.task.prompt}</p></div>
      <div className="side">
        <h2>{t.task.title}</h2>
        <p className="soft">{t.task.done}</p>
        <div className="acts"><Button big tone="accent" icon={copied ? Check : Copy} onClick={() => void copy()}>{copied ? t.task.copied : t.task.copy}</Button></div>
      </div>
    </>
  );
}

function Tick() {
  return (
    <motion.svg className="tick" width={72} height={72} viewBox="0 0 72 72" initial={{ scale: 0.88, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop} aria-hidden>
      <circle cx="36" cy="36" r="34" fill="var(--ok)" />
      <motion.path d="M22 37.5l9.5 9.5L50.5 27" fill="none" stroke="var(--on-ok)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.24, delay: 0.08, ease: [0.3, 0, 0.2, 1] }} />
    </motion.svg>
  );
}

/** The answer falls onto the line and becomes part of the project. */
async function spark(from: Element | null | undefined, goal: Element | undefined) {
  if (!from || !goal) return;
  const [a, b] = [from.getBoundingClientRect(), goal.getBoundingClientRect()];
  const dot = document.createElement("i");
  dot.className = "spark";
  document.body.append(dot);
  // Placed on the page, not on the window, so scrolling meanwhile doesn't pull it off course.
  const x = [a.x + a.width / 2 + scrollX, b.x + b.width / 2 + scrollX];
  const y = [a.y + a.height / 2 + scrollY, b.y + 40 + scrollY];
  void animate(dot, { x }, { duration: 0.4, ease: [0.3, 0, 0.4, 1] });
  await animate(dot, { y, scale: [1, 0.5] }, { duration: 0.4, ease: [0.6, 0, 0.8, 0.6] });
  void animate(dot, { opacity: 0, scale: 3 }, { duration: 0.24 }).then(() => dot.remove());
}
