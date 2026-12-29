import { AnimatePresence, type MotionValue, motion, useMotionValueEvent, useReducedMotionConfig, useScroll, useSpring, useTransform } from "motion/react";
import { useRef, useState } from "react";
import { spring } from "../../../ui/src/lib/motion";
import { Undo2 } from "lucide-react";
import { file } from "../links";
import { markOf } from "../marks";
import type { Day, Text } from "../text/type";
import { Mark } from "./ui";

/** Days stand behind each other. Scrolling down walks back: today passes you, the day before comes closer. */
export function Past({ t }: { t: Text["past"] }) {
  const ref = useRef<HTMLElement>(null);
  const last = t.days.length - 1;
  const calm = useReducedMotionConfig();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  // Every day stands still for a while, so most of the way there is one clear picture.
  const stops = t.days.flatMap((_, i) => [(i + 0.12) / (last + 1), (i + 0.72) / (last + 1)]);
  const raw = useTransform(scrollYProgress, stops, t.days.flatMap((_, i) => [i, i]));
  const soft = useSpring(raw, { stiffness: 260, damping: 40, mass: 0.6 });
  const at = calm ? raw : soft;
  const [day, setDay] = useState(0);
  const [way, setWay] = useState(1);
  useMotionValueEvent(at, "change", (v) => {
    const next = Math.min(last, Math.max(0, Math.round(v)));
    if (next !== day) {
      setWay(next > day ? 1 : -1);
      setDay(next);
    }
  });
  const d = t.days[day];
  return (
    <section className="past night" ref={ref}>
      <div className="sr">
        <h2>{t.title}</h2>
        <ol>{t.days.map((x) => <li key={x.n}>{x.n} {x.month}. {x.title}. {x.text}</li>)}</ol>
      </div>
      <div className="past-view" aria-hidden>
        <header className="wrap">
          <p className="display">{t.title}</p>
          <p className="lead">{t.lead}</p>
        </header>
        <div className="wrap past-main">
          <div className="when">
            <p>{d.weekday}</p>
            <b>
              <AnimatePresence mode="popLayout" initial={false} custom={way}>
                <motion.span key={d.n} custom={way} variants={{ in: (w: number) => ({ y: calm ? 0 : w * 40, opacity: 0 }), here: { y: 0, opacity: 1 }, out: (w: number) => ({ y: calm ? 0 : w * -40, opacity: 0 }) }} initial="in" animate="here" exit="out" transition={spring.move}>{d.n}</motion.span>
              </AnimatePresence>
            </b>
            <p>{d.month}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={d.n} className="what" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
                <h3>{d.title}</h3>
                <p>{d.text}</p>
                <small><Mark name={markOf(d.who)} />{d.who}{day === 2 && <em><Undo2 size={16} strokeWidth={1.75} aria-hidden />{t.undone}</em>}</small>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="stack">{t.days.map((x, i) => <Slab key={x.n} d={x} i={i} at={at} of={t.days.length} calm={!!calm} />)}</div>
        </div>
        <div className="wrap"><Ruler at={at} last={last} label={t.day.replace("{n}", String(last + 1 - day))} /></div>
      </div>
    </section>
  );
}

function Slab({ d, i, at, of, calm }: { d: Day; i: number; at: MotionValue<number>; of: number; calm: boolean }) {
  // Ahead of the visitor is positive, already passed is negative.
  const far = useTransform(at, (v) => i - v);
  const transform = useTransform(far, (f) => {
    if (calm) return "none";
    return f >= 0 ? `translateY(${-f * 9}%) scale(${1 - f * 0.08})` : `translateY(${-f * 32}%) scale(${1 - f * 0.12})`;
  });
  const opacity = useTransform(far, (f) => (calm ? (Math.abs(f) < 0.5 ? 1 : 0) : f < 0 ? Math.max(0, 1 + f * 1.8) : f > 3 ? Math.max(0, 4 - f) : 1));
  const dusk = useTransform(far, (f) => Math.min(0.85, Math.max(0, f) * 0.34));
  const visibility = useTransform(opacity, (o) => (o < 0.01 ? "hidden" : "visible"));
  return (
    <motion.div className="slab" style={{ transform, opacity, visibility, zIndex: of - i }}>
      <img src={file(`garden/${d.picture}`)} alt="" width={840} height={560} loading="lazy" />
      <motion.i style={{ opacity: dusk }} />
    </motion.div>
  );
}

/** Where you are between the first day and today. */
function Ruler({ at, last, label }: { at: MotionValue<number>; last: number; label: string }) {
  const left = useTransform(at, (v) => `${100 - (Math.min(last, Math.max(0, v)) / last) * 100}%`);
  return (
    <div className="ruler">
      <span>{label}</span>
      <div>{Array.from({ length: last + 1 }, (_, i) => <s key={i} style={{ left: `${(i / last) * 100}%` }} />)}<motion.i style={{ left }} /></div>
    </div>
  );
}
