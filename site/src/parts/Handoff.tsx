import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotionConfig } from "motion/react";
import { ArrowDownToLine, ArrowUpFromLine, CircleCheck, CirclePlay, FilePenLine, FileText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { spring } from "../../../ui/src/lib/motion";
import { AGENTS } from "../marks";
import type { Text } from "../text/type";
import { Button, Logo, Mark } from "./ui";

const ICONS = [FilePenLine, CircleCheck, CirclePlay];
/** How far the memory stands out of its slot, and how far a hand must pull to mean it. */
const LIFT = 52;
const MEANT = 24;

/** Change the agent and the work goes on. Take the memory out and it doesn't. */
export function Handoff({ t }: { t: Text["handoff"] }) {
  const c = t.console;
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const calm = useReducedMotionConfig();
  const touched = useRef(false);
  const [agent, setAgent] = useState(0);
  const [memory, setMemory] = useState(true);
  // Every question gets a number, so asking the same thing twice is answered twice. 0 is the page before anything ran.
  const [turn, setTurn] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  const press = (i: number) => {
    touched.current = true;
    setAgent(i);
    setTurn((n) => n + 1);
  };
  const plug = (on: boolean) => {
    touched.current = true;
    setMemory(on);
    setTurn((n) => n + 1);
  };
  // It plays two turns by itself, to show what the keys are for. Then it's the visitor's.
  useEffect(() => {
    if (!seen || touched.current) return;
    setTurn(1);
    if (calm) return;
    const second = setTimeout(() => {
      if (touched.current) return;
      setAgent(1);
      setTurn(2);
    }, 5200);
    return () => clearTimeout(second);
  }, [seen, calm]);

  const [id, name] = AGENTS[agent];
  const reply = (memory ? c.knows : c.lost)[agent % 3];
  return (
    <section className="handoff wrap" id="how">
      <header>
        <h2 className="display">
          {t.before} <Name name={name} plain={t.any} /> <span className="then">{t.after}</span>
        </h2>
        <p className="lead">{c.lead}</p>
      </header>
      <div className="console" ref={ref} role="group" aria-label={c.label}>
        <div className="bay" data-out={!memory || undefined}>
          <Cartridge label={c.memory} memory={memory} plug={plug} />
          <div className="lip">
            <span className="led" data-on={memory || undefined} />
            <Button icon={memory ? ArrowUpFromLine : ArrowDownToLine} onClick={() => plug(!memory)}>{memory ? c.out : c.in}</Button>
          </div>
        </div>
        <div className="keys">
          {AGENTS.map(([k, n], i) => (
            <button key={k} type="button" className="key" data-metal={k} aria-pressed={agent === i} onClick={() => press(i)}>
              <span className="cap metal"><span className="led" data-on={agent === i || undefined} /><Mark name={k} size={28} /><b>{n}</b></span>
            </button>
          ))}
        </div>
        <div className="screen night" data-memory={memory || undefined}>
          <p className="screen-top"><Mark name={id} size={20} /><b>{name}</b><span><i className="led" data-on={memory || undefined} />{memory ? c.reads : c.blank}</span></p>
          <div className="talk" aria-hidden data-lost={!memory || undefined}>
            <motion.p key={`you-${turn}`} className="you" initial={turn ? { y: 12, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} transition={spring.move}>{c.you}</motion.p>
            {memory && <motion.p key={`read-${turn}`} className="read" initial={turn ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ ...spring.quick, delay: 0.3 }}>{["STATE.md", "RULES.md", "changes/"].map((f) => <span key={f}><FileText size={16} strokeWidth={1.75} />{f}</span>)}</motion.p>}
            {(turn > 0 || !ready) && <Typed key={turn} text={reply} still={!turn || !!calm} />}
          </div>
          <p className="sr" role="status">{turn > 0 && `${name}: ${reply}`}</p>
        </div>
      </div>
      <p className="hint">{c.note}</p>
      <ol className="three">
        {t.steps.map((s, i) => {
          const Icon = ICONS[i];
          return <li key={s.title}><Icon size={28} strokeWidth={1.5} aria-hidden /><h3>{s.title}</h3><p>{s.text}</p></li>;
        })}
      </ol>
    </section>
  );
}

/** Pull it, tap it, or use the button below it. */
function Cartridge({ label, memory, plug }: { label: string; memory: boolean; plug: (on: boolean) => void }) {
  const y = useMotionValue(0);
  const calm = useReducedMotionConfig();
  const [hand, setHand] = useState(false);
  // On a touch screen a pull means scrolling, so there it is only tapped.
  useEffect(() => setHand(matchMedia("(pointer: fine)").matches), []);
  const settle = (on: boolean) => animate(y, on ? 0 : -LIFT, calm ? { duration: 0 } : spring.glide);
  useEffect(() => void settle(memory), [memory, calm]);
  return (
    <motion.div className="cart metal" data-metal="plain" aria-hidden tabIndex={-1} style={{ y }} drag={hand && "y"} dragConstraints={{ top: -LIFT, bottom: 0 }} dragElastic={0.08} dragMomentum={false} onTap={() => plug(!memory)}
      onDragEnd={(_, { offset }) => {
        if (memory ? offset.y < -MEANT : offset.y > MEANT) plug(!memory);
        else void settle(memory);
      }}>
      <span className="grip" />
      <span className="label"><Logo size={36} /><span><b>{label}</b><small>niobium/</small></span></span>
      <span className="pins" />
    </motion.div>
  );
}

/** The name in the headline is the key that is pressed. */
function Name({ name, plain }: { name: string; plain: string }) {
  return (
    <span className="agents">
      <span className="sr">{plain}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={name} aria-hidden className="agent" initial={{ y: "50%", opacity: 0 }} animate={{ y: "0%", opacity: 1 }} exit={{ y: "-50%", opacity: 0 }} transition={spring.move}>{name}</motion.span>
      </AnimatePresence>
    </span>
  );
}

/** The whole reply has its place from the start, so nothing jumps while it is being written. */
function Typed({ text, still }: { text: string; still: boolean }) {
  const [n, setN] = useState(still ? text.length : 0);
  useEffect(() => {
    if (still) return;
    let frame = 0;
    const from = performance.now() + 600;
    const step = (now: number) => {
      setN(Math.max(0, Math.floor((now - from) / 14)));
      if (now - from < text.length * 14) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [text, still]);
  return <p className="says">{text.slice(0, n)}{n < text.length && <><i className="caret" /><span className="unsaid">{text.slice(n)}</span></>}</p>;
}
