import { motion, useInView, useReducedMotionConfig, useSpring } from "motion/react";
import { EyeOff, Scale, UserRoundX } from "lucide-react";
import { type PointerEvent, type ReactNode, useRef } from "react";
import type { Text } from "../text/type";
import { Logo } from "./ui";

const FACTS = [UserRoundX, EyeOff, Scale];

/** Niobium behind a window. The four panes close, and the three steps climb into place. */
export function End({ t, children }: { t: Text["end"]; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const calm = useReducedMotionConfig();
  const [rotateX, rotateY] = [useSpring(8, { stiffness: 120, damping: 24 }), useSpring(-22, { stiffness: 120, damping: 24 })];
  const lean = (e: PointerEvent) => {
    if (calm || e.pointerType !== "mouse") return;
    const b = ref.current!.getBoundingClientRect();
    rotateX.set(8 - ((e.clientY - b.top) / b.height - 0.5) * 16);
    rotateY.set(-22 + ((e.clientX - b.left) / b.width - 0.5) * 24);
  };
  return (
    <section className="end wrap" ref={ref} data-seen={seen || undefined} onPointerMove={lean}>
      <div>
        <h2 className="display">{t.title}</h2>
        <p className="lead">{t.lead}</p>
        {children}
        <ul className="facts">{t.facts.map((f, i) => { const Icon = FACTS[i]; return <li key={f}><Icon size={20} strokeWidth={1.5} aria-hidden />{f}</li>; })}</ul>
      </div>
      <div className="view" aria-hidden>
        <motion.div className="glass" style={{ rotateX, rotateY }}>
          <Logo size={320} rise />
          <i /><i /><i /><i />
        </motion.div>
      </div>
    </section>
  );
}
