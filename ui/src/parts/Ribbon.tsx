import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { spring } from "../lib/motion";
import { ago, plan, statusText, waiting } from "../lib/text";
import type { Entry, Snapshot } from "../lib/types";

const MAX = 150;
const tall = { S: 0.46, M: 0.7, L: 1 } as Record<string, number>;

const kind = (e: Entry) => (e.kind === "decision" ? "turn" : e.kind === "attempt" || e.status === "failed" || e.status === "undone" ? "gone" : e.kind === "task" ? "ahead" : waiting(e) ? "wait" : "built");
export const inHistory = (e: Entry) => e.kind === "change" || e.kind === "decision" || e.kind === "attempt";

/** An answer runs through the whole project, starting at its own bar. */
export function ripple(id: string) {
  if (document.documentElement.dataset.motion === "reduced") return;
  const bars = [...document.querySelectorAll<HTMLElement>(".app .bars s")];
  const from = bars.findIndex((b) => b.dataset.bar === id);
  if (from < 0) return;
  const gap = Math.min(42, 900 / bars.length);
  bars.forEach((b, i) => {
    const d = Math.abs(i - from);
    const up = Math.max(0.25, 1 - d / 14);
    b.animate([{ transform: "none" }, { transform: `translateY(${-13 * up}px) scaleY(${1 + 0.7 * up})`, offset: 0.35 }, { transform: `translateY(${3 * up}px) scaleY(${1 - 0.12 * up})`, offset: 0.7 }, { transform: "none" }], { duration: 620, delay: d * gap, easing: "ease-out" });
  });
}

/**
 * The whole project in one line. A bar is a change, as tall as the work was, a
 * dot is a decision, and outlines are what is still planned. Bars rise under
 * the pointer, so even a long history stays easy to hit.
 */
export function Ribbon({ snap, onPick, at, ahead }: { snap: Snapshot; onPick: (e: Entry) => void; at?: string; ahead?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<number | null>(null);
  const groups = useMemo(() => {
    const past = snap.entries.filter(inHistory).reverse();
    const next = ahead ? plan(snap).todo.slice(0, 12) : [];
    const per = Math.max(1, Math.ceil(past.length / (MAX - next.length)));
    // In a long history one bar stands for several steps. A step that waits, or
    // failed, never hides behind the others.
    const out: Entry[][] = [];
    for (let i = past.length; i > 0; i -= per) out.unshift(past.slice(Math.max(0, i - per), i));
    return [...out, ...next.map((e) => [e])];
  }, [snap, ahead]);
  useEffect(() => setOver(null), [at]);
  if (!groups.length) return null;
  const past = groups.filter((g) => g[0].kind !== "task").length;
  const lead = (g: Entry[]) => g.find(waiting) ?? g.find((e) => e.kind === "change") ?? g[g.length - 1];
  const cur = over ?? groups.findIndex((g) => g.some((e) => e.id === at));

  const point = (x: number | null): number | null => {
    const bars = [...ref.current!.querySelectorAll<HTMLElement>("i")];
    let best: number | null = null;
    let near = Infinity;
    const at = bars.map((b) => b.offsetLeft + b.offsetWidth / 2);
    const left = ref.current!.getBoundingClientRect().left;
    const pitch = at.length > 1 ? at[1] - at[0] : 40;
    const reach = Math.max(46, pitch * 1.3);
    bars.forEach((b, i) => {
      const d = x === null ? Infinity : Math.abs(at[i] - (x - left));
      if (d < near) (near = d), (best = i);
      b.style.setProperty("--rise", String(d < reach ? 1 + 0.55 * Math.cos((d / reach) * (Math.PI / 2)) : 1));
    });
    setOver(best);
    return best;
  };
  const step = (d: number) => setOver((o) => Math.min(groups.length - 1, Math.max(0, (o ?? groups.length - 1) + d)));
  const name = cur >= 0 ? groups[cur] : undefined;
  const says = name && lead(name);

  return (
    <div className="ribbon">
      <div
        ref={ref}
        className="bars"
        style={{ "--n": groups.length } as React.CSSProperties}
        role="slider"
        tabIndex={0}
        aria-label="Steps in this project"
        aria-valuemin={1}
        aria-valuemax={groups.length}
        aria-valuenow={(cur >= 0 ? cur : groups.length - 1) + 1}
        aria-valuetext={lead(groups[cur >= 0 ? cur : groups.length - 1]).title}
        onPointerMove={(e) => point(e.clientX)}
        onPointerLeave={() => point(null)}
        onBlur={() => setOver(null)}
        onClick={(e) => {
          const i = point(e.clientX);
          if (i !== null) onPick(lead(groups[i]));
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") (e.preventDefault(), step(-1));
          if (e.key === "ArrowRight") (e.preventDefault(), step(1));
          if (e.key === "Enter" && over !== null) onPick(lead(groups[over]));
        }}
      >
        {groups.map((g, i) => {
          const e = lead(g);
          const h = kind(e) === "turn" ? 0.2 : kind(e) === "gone" ? 0.22 : Math.max(...g.map((x) => tall[x.size] ?? 0.55));
          return (
            <motion.i key={e.id} layout="position" className={`${kind(e)} ${i === cur ? "on" : ""} ${i === past ? "now" : ""}`} style={{ "--h": h } as React.CSSProperties} initial={{ opacity: 0, scaleY: 0.1 }} animate={{ opacity: 1, scaleY: 1 }} transition={{ ...spring.pop, delay: Math.min(i * 0.012, 0.35) }}>
              <s data-bar={e.id} />
            </motion.i>
          );
        })}
      </div>
      <p className="said" aria-hidden>
        {says ? <><b>{says.title}</b>{name.length > 1 && ` and ${name.length - 1} more`}<span>{says.kind === "task" ? "Planned" : `${statusText(says)}, ${ago(says.created)}`}</span></> : <span>{past === 0 ? <em>Planned</em> : [...new Set([ago(groups[0][0].created).replace(/^./, (c) => c.toUpperCase()), "Today"])].map((t, i, l) => <em key={t} style={{ flex: i === l.length - 1 ? groups.length - past : past }}>{t}</em>)}</span>}
      </p>
    </div>
  );
}
