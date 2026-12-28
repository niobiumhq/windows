import { AnimatePresence, motion, type MotionValue, useMotionValue, useMotionValueEvent, useReducedMotionConfig, useSpring, useTransform } from "motion/react";
import { ArrowDown, ArrowUp, ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { spring } from "../lib/motion";
import { open, set, toast, useStore } from "../lib/store";
import { agentName, ago, dayName, options, part, steps } from "../lib/text";
import type { Entry, Snapshot } from "../lib/types";
import { Sides, Steps } from "../parts/Answer";
import { Light } from "../parts/Light";
import { Inline } from "../parts/Markdown";
import { useProof } from "../parts/Proof";
import { inHistory, Ribbon } from "../parts/Ribbon";
import { Button, IconButton, Mark, Status, useDialog } from "../parts/ui";

/** The project's past as a row of cards that goes back in space as it goes back in time. */
export function Travel({ snap }: { snap: Snapshot }) {
  const on = useStore((s) => s.travel);
  const empty = !snap.entries.some(inHistory);
  useEffect(() => {
    if (!on || !empty) return;
    set({ travel: false });
    toast("Nothing has happened yet. The first change will show up here.", "plain");
  }, [on, empty]);
  return <AnimatePresence>{on && !empty && <Space key="space" snap={snap} />}</AnimatePresence>;
}

const BEHIND = 7;

function Space({ snap }: { snap: Snapshot }) {
  const ref = useRef<HTMLDivElement>(null);
  const covered = useStore((s) => !!s.detail);
  const calm = useReducedMotionConfig();
  const list = useMemo(() => snap.entries.filter(inHistory), [snap]);
  const last = list.length - 1;
  const goal = useMotionValue(calm ? 0 : -1.5);
  const smooth = useSpring(goal, { stiffness: 150, damping: 24, mass: 0.9 });
  const at = calm ? goal : smooth;
  const [cur, setCur] = useState(0);
  useMotionValueEvent(at, "change", (v) => setCur(Math.min(last, Math.max(0, Math.round(v)))));
  const close = () => set({ travel: false });
  useDialog(ref, close);
  useEffect(() => goal.set(0), []);

  const to = (v: number) => {
    const end = Math.min(last, Math.max(0, v));
    const way = end - at.get();
    // A long way flies only its last few cards.
    if (!calm && Math.abs(way) > 9) smooth.jump(end - Math.sign(way) * 5);
    goal.set(end);
  };
  const step = (d: number) => to(Math.round(goal.get()) + d);
  // The wheel flies freely, then settles on the nearest card.
  const rest = useRef(0);
  const wheel = (y: number) => {
    to(goal.get() + Math.max(-1, Math.min(1, y / 180)));
    clearTimeout(rest.current);
    rest.current = window.setTimeout(() => to(Math.round(goal.get())), 130);
  };
  useEffect(() => () => clearTimeout(rest.current), []);

  const e = list[Math.min(cur, last)];
  // A step without a picture keeps the light of the last one.
  const shot = useProof(e, "first-image")?.[0];
  const lit = useRef<string>(undefined);
  if (shot) lit.current = shot.url;
  if (!e) return null;
  const day = dayName(e.created);
  const date = new Date(e.created);

  return (
    <motion.div
      ref={ref}
      className="space night"
      role="dialog"
      aria-modal
      aria-label="Back in time"
      tabIndex={-1}
      inert={covered}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.22 } }}
      transition={{ duration: 0.3 }}
      onWheel={(x) => wheel(Math.abs(x.deltaY) > Math.abs(x.deltaX) ? x.deltaY : -x.deltaX)}
      // Before the project line sees them, so the keys mean the same everywhere in here.
      onKeyDownCapture={(x) => {
        const d = { ArrowUp: 1, ArrowLeft: 1, ArrowDown: -1, ArrowRight: -1, PageUp: 5, PageDown: -5, Home: -1e6, End: 1e6 }[x.key];
        if (d) (x.preventDefault(), x.stopPropagation(), step(d));
        if (x.key === "Enter" && x.target === x.currentTarget) open(e.id, "travel");
      }}
    >
      <Light url={lit.current} />
      <div className="tunnel" aria-hidden>
        {list.map((x, i) => (i < cur - 2 || i > cur + BEHIND ? null : <Card key={x.id} e={x} i={i} at={at} front={i === cur} pick={() => (i === cur ? open(x.id, "travel") : to(i))} />))}
      </div>
      <div className="moment">
        <div className="when">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.h2 key={day} initial={{ opacity: 0, y: 26, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -26, filter: "blur(8px)" }} transition={spring.move}>{day}</motion.h2>
          </AnimatePresence>
        </div>
        <div className="what-then" role="status">
          <p className="by">{date.toLocaleDateString("en", { month: "long", day: "numeric" })}, {date.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}</p>
          <h3>{e.title}</h3>
          <p className="soft"><Inline text={(e.kind === "decision" ? (e.fields.choice ? `You chose: ${e.fields.choice}` : part.why(e)) : e.kind === "attempt" ? part.failed(e) || part.what(e) : part.what(e)).split("\n")[0]} /></p>
          <p className="by"><Status entry={e} />{e.agent && <span>{agentName(e.agent)}</span>}</p>
        </div>
        <div className="acts">
          <Button size="big" tone="accent" icon={ArrowUpRight} onClick={() => open(e.id, "travel")}>Open</Button>
          <span className="glass updown">
            <IconButton label="Earlier" title="Earlier (Up arrow)" icon={ArrowUp} disabled={cur >= last} onClick={() => step(1)} />
            <IconButton label="Later" title="Later (Down arrow)" icon={ArrowDown} disabled={cur <= 0} onClick={() => step(-1)} />
          </span>
        </div>
      </div>
      <Ribbon snap={snap} at={e.id} onPick={(x) => to(Math.max(0, list.indexOf(x)))} />
      <motion.button type="button" className="back glass" aria-label="Back to today" title={`Back to today (Esc). The last step was ${ago(list[0].created)}.`} whileTap={{ scale: 0.95 }} transition={spring.press} onClick={close}>Today</motion.button>
    </motion.div>
  );
}

/** Ahead of you: smaller, higher and dimmer. Behind you: it passes by and is gone. */
function Card({ e, i, at, front, pick }: { e: Entry; i: number; at: MotionValue<number>; front: boolean; pick: () => void }) {
  const shots = useProof(e, "first-image");
  const shot = shots?.[0];
  const far = useTransform(at, (v) => i - v);
  const transform = useTransform(far, (d) => (d >= 0 ? `translate3d(0, ${-d * 44}px, ${-d * 210}px)` : `translate3d(0, ${-d * 240}px, ${-d * 330}px) rotateX(${d * 14}deg)`));
  const opacity = useTransform(far, [-0.75, -0.2, 0, BEHIND - 1.6, BEHIND - 0.4], [0, 1, 1, 1, 0]);
  const dim = useTransform(far, [0, 1, BEHIND], [0, 0.3, 0.86]);
  const out = e.status === "undone" || e.kind === "attempt";
  return (
    <motion.div className={`slab ${out ? "out" : ""}`} data-from={front ? `travel-${e.id}` : undefined} style={{ transform, opacity, zIndex: 1000 - i }} onClick={pick}>
      {shot ? <img className="shot" src={shot.url} alt="" decoding="sync" /> : (shots || !e.proof.length) && (
        <div className="page-then">
          <p className="top"><Mark e={e} size={22} />{e.kind === "decision" ? "A question for you" : e.kind === "attempt" ? "An idea that didn't work" : "A change"}</p>
          <b>{e.title}</b>
          {e.kind === "decision" ? (
            <div className="versus">{options(e).slice(0, 3).map((o) => <div key={o.name} className="option" data-on={o.name === e.fields.choice || undefined} data-lost={(!!e.fields.choice && o.name !== e.fields.choice) || undefined}><h3>{o.name}</h3><Sides o={o} /></div>)}</div>
          ) : e.kind === "attempt" ? (
            part.instead(e) && <p className="big"><span>Better: </span><Inline text={part.instead(e).split("\n")[0]} /></p>
          ) : (
            <Steps list={steps(part.check(e)).slice(0, 4)} />
          )}
        </div>
      )}
      <motion.i style={{ opacity: dim }} />
    </motion.div>
  );
}
