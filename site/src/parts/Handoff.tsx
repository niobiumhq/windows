import { AnimatePresence, motion, useInView, useReducedMotionConfig } from "motion/react";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { spring } from "../../../ui/src/lib/motion";
import type { Text } from "../text/type";

/** One change on its way from the agent, through you, to the next agent. */
export function Handoff({ t }: { t: Text["handoff"] }) {
  const [step, setStep] = useState(0);
  return (
    <section className="handoff wrap" id="how">
      <h2 className="display">
        {t.before} <Agents last={t.any} /> {t.after}
      </h2>
      <div className="relay">
        <ol>
          {t.steps.map((s, i) => <Stop key={s.title} on={step === i} arrive={() => setStep(i)} title={s.title} text={s.text}><Sheet t={t} step={i} /></Stop>)}
        </ol>
        <div className="relay-view" aria-hidden><Sheet t={t} step={step} /></div>
      </div>
    </section>
  );
}

function Stop({ title, text, on, arrive, children }: { title: string; text: string; on: boolean; arrive: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  const here = useInView(ref, { margin: "-45% 0px -45% 0px" });
  const tell = useRef(arrive);
  tell.current = arrive;
  useEffect(() => {
    if (here) tell.current();
  }, [here]);
  return (
    <li ref={ref} data-on={on || undefined}>
      <h3>{title}</h3>
      <p>{text}</p>
      <div className="inline-view" aria-hidden>{children}</div>
    </li>
  );
}

const NAMES = ["Claude Code", "Codex", "Antigravity"];

/** The agent changes, the sentence doesn't. It goes through the names once and rests on the last. */
function Agents({ last }: { last: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, amount: 1 });
  const calm = useReducedMotionConfig();
  const [i, setI] = useState(0);
  const all = [...NAMES, last];
  useEffect(() => {
    if (!seen || i >= all.length - 1) return;
    const next = setTimeout(() => setI(calm ? all.length - 1 : i + 1), 1400);
    return () => clearTimeout(next);
  }, [seen, i, calm, all.length]);
  return (
    <span className="agents" ref={ref}>
      <span className="sr">{last}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={all[i]} aria-hidden className="agent" exit="gone" initial="below" animate="here">
          {/* Words stay whole, so a long name can wrap on a phone. */}
          {all[i].split(" ").map((word, w, words) => (
            <span key={w} className="word">
              {[...word].map((c, k) => (
                <motion.span key={k} variants={{ below: { y: "60%", opacity: 0 }, here: { y: "0%", opacity: 1 }, gone: { y: "-60%", opacity: 0 } }} transition={{ ...spring.move, delay: (words.slice(0, w).join("").length + k) * 0.02 }}>{c}</motion.span>
              ))}
              {w < words.length - 1 && " "}
            </span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Sheet({ t, step }: { t: Text["handoff"]; step: number }) {
  const f = t.file;
  return (
    <div className="sheet" data-step={step}>
      <div className="paper-file">
        <p className="path">niobium/changes/dark-garden.md</p>
        <dl>
          <div><dt>title</dt><dd>{f.title}</dd></div>
          <div className="state">
            <dt>status</dt>
            <dd>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={step ? 1 : 0} className={step ? "ok" : "turn"} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={spring.move}>{f.status[step ? 1 : 0]}</motion.span>
              </AnimatePresence>
            </dd>
          </div>
          <motion.div className="checked" initial={false} animate={{ opacity: step ? 1 : 0 }} transition={spring.move}><dt>checked</dt><dd>{f.checked}</dd></motion.div>
        </dl>
        <h4>{f.what}</h4>
        <p>{f.whatText}</p>
        <h4>{f.how}</h4>
        <p>{f.howText}</p>
        <motion.span className="stamp" initial={false} animate={{ scale: step ? 1 : 0.9, opacity: step ? 1 : 0 }} transition={spring.pop}><Check size={20} strokeWidth={2.5} aria-hidden /></motion.span>
      </div>
      <motion.div className="chat" initial={false} animate={{ y: step === 2 ? 0 : 24, opacity: step === 2 ? 1 : 0 }} transition={spring.glide}>
        <p className="you">{t.chat.you}</p>
        <p className="agent-says">{t.chat.agent}</p>
      </motion.div>
    </div>
  );
}
