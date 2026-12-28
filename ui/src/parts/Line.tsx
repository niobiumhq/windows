import { type KeyboardEvent, type PointerEvent, type ReactNode, useMemo, useRef, useState } from "react";
import { open, set, useStore } from "../lib/store";
import { t, tn } from "../lib/i18n";
import { dayName, inHistory, plan, statusText } from "../lib/text";
import type { Entry, Snapshot } from "../lib/types";
import { Mark } from "./ui";

/** `shape`: a bar rises, a drop hangs below, a turn sits on the line, `now` is the present. */
export type Cell = { key: string; shape: "bar" | "drop" | "turn" | "now" | "ahead"; tone?: "ok" | "turn" | "stale" | "off"; h?: number; say: string; from?: string };

/**
 * One line with everything on it. It is one control for the keyboard: arrows
 * walk along it and Enter opens the step.
 */
export function Track({ cells, at, label, onHover, onPick }: { cells: Cell[]; at?: number; label: string; onHover?: (i: number | null) => void; onPick: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState<number | null>(null);
  const now = at ?? near ?? cells.findLastIndex((c) => c.shape === "now");
  const show = (i: number | null) => (setNear(i), onHover?.(i));
  const under = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.min(cells.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * cells.length)));
  };
  const key = (e: KeyboardEvent) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -cells.length, End: cells.length }[e.key];
    if (e.key === "Enter" && at === undefined) {
      e.preventDefault();
      e.stopPropagation();
      onPick(now);
    }
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    const i = Math.min(cells.length - 1, Math.max(0, now + d));
    if (at === undefined) show(i);
    else onPick(i);
  };
  return (
    <div
      ref={ref}
      className="track"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={cells.length}
      aria-valuenow={now + 1}
      aria-valuetext={cells[now]?.say}
      onPointerMove={(e) => under(e) !== near && show(under(e))}
      onPointerLeave={() => show(null)}
      onBlur={() => show(null)}
      onClick={(e) => onPick(under(e as unknown as PointerEvent))}
      onKeyDown={key}
    >
      {cells.map((c, i) => (
        <i key={c.key} className={`${c.shape === "turn" ? "gem" : c.shape} ${c.tone ?? ""}`} data-on={i === (at ?? near) || undefined} data-from={c.from}><s style={c.h ? ({ "--h": c.h } as React.CSSProperties) : undefined} /></i>
      ))}
    </div>
  );
}

const HEIGHT: Record<string, number> = { S: 0.36, M: 0.62, L: 1 };
const MOST = 96;

const toneOf = (e: Entry, stale: Set<string>): Cell["tone"] =>
  e.claimed || stale.has(e.id) ? "stale" : e.status === "works" ? "ok" : e.status === "needs-check" || e.status === "open" ? "turn" : e.kind === "decision" ? undefined : "off";
const fell = (e: Entry) => e.kind === "attempt" || e.status === "undone" || e.status === "failed";

/** The whole project from its first day to what is planned. */
export function ProjectLine({ snap }: { snap: Snapshot }) {
  const audit = useStore((s) => s.audit);
  const [near, setNear] = useState<number | null>(null);
  const { cells, what, past, ahead } = useMemo(() => {
    const stale = new Set(audit?.stale.map((s) => s.id));
    const past = snap.entries.filter(inHistory).reverse();
    const p = plan(snap);
    const ahead = [...p.doing, ...p.todo];
    const soon = ahead.slice(0, 12);
    // A long history shares its bars. What waits for the person always keeps its own.
    const per = Math.ceil(past.length / MOST);
    const packs: Entry[][] = [];
    for (const e of past) {
      const last = packs.at(-1);
      const own = toneOf(e, stale) === "turn";
      if (per > 1 && last && last.length < per && !own && toneOf(last[0], stale) !== "turn") last.push(e);
      else packs.push([e]);
    }
    const what: (Entry[] | null)[] = [...packs, null, ...soon.map((t) => [t])];
    const cells: Cell[] = [
      ...packs.map((l): Cell => {
        const e = l[0];
        if (l.length > 1) return { key: e.id, shape: "bar", tone: l.every((x) => toneOf(x, stale) === "ok") ? "ok" : undefined, h: Math.max(...l.map((x) => HEIGHT[x.size] ?? 0.5)), say: `${tn(l.length, "{n} step", "{n} steps")}, ${dayName(e.created)}` };
        return { key: e.id, shape: e.kind === "decision" ? "turn" : fell(e) ? "drop" : "bar", tone: toneOf(e, stale), h: HEIGHT[e.size] ?? 0.5, say: `${e.title}, ${statusText(e)}, ${dayName(e.created)}`, from: `line-${e.id}` };
      }),
      { key: "now", shape: "now", say: t("Now") },
      ...soon.map((t): Cell => ({ key: t.id, shape: "ahead", say: `${t.title}, ${statusText(t)}`, from: `line-${t.id}` })),
    ];
    return { cells, what, past, ahead };
  }, [snap, audit]);
  if (!past.length && !ahead.length) return null;
  const now = (cells.findIndex((c) => c.shape === "now") + 0.5) / cells.length;
  const began = past[0] && dayName(past[0].created);

  const l = near === null ? null : what[near];
  let say: ReactNode = null;
  if (l?.length === 1) say = <><Mark e={l[0]} size={16} /><b className="clip">{l[0].title}</b><span className="hint">{statusText(l[0])}{inHistory(l[0]) && `, ${dayName(l[0].created)}`}</span></>;
  else if (l) say = <><b>{tn(l.length, "{n} step", "{n} steps")}</b><span className="hint">{dayName(l[0].created)}</span></>;
  return (
    <section className="thread" aria-label={t("The whole project")}>
      <p className="thread-say" aria-hidden>{say ?? <span className="hint">{past.length ? (began === t("Today") ? tn(past.length, "{n} step today", "{n} steps today") : tn(past.length, "{n} step since {day}", "{n} steps since {day}", { day: began! })) : t("The first step is still ahead")}</span>}</p>
      <Track
        cells={cells}
        label={t("Steps of the project. Arrow keys walk, Enter opens")}
        onHover={setNear}
        onPick={(i) => {
          const x = what[i];
          if (x?.length === 1) open(x[0].id, "line");
          else if (x) set({ travel: { day: x[0].created.slice(0, 10) } });
        }}
      />
      <p className="thread-ends" aria-hidden><span>{now > 0.2 && began}</span><span style={{ left: `${now * 100}%` }}>{t("Now")}</span><span>{now < 0.8 && ahead.length > 0 && t("{n} planned", { n: ahead.length })}</span></p>
    </section>
  );
}

/** Where on the line a change stands, for the spark that lands there. */
export const placeOnLine = (id: string) => document.querySelector<HTMLElement>(`.track [data-from="${CSS.escape(`line-${id}`)}"]`);
