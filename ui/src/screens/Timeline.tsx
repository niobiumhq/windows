import { AnimatePresence, motion } from "motion/react";
import { History } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { spring } from "../lib/motion";
import { open, set } from "../lib/store";
import { agentName, dayName, daysAgo, part } from "../lib/text";
import type { Entry, Snapshot } from "../lib/types";
import { Inline } from "../parts/Markdown";
import { useProof } from "../parts/Proof";
import { inHistory, Ribbon } from "../parts/Ribbon";
import { Button, Empty, Mark, Page, Segmented, Status } from "../parts/ui";

type Filter = "all" | "change" | "decision" | "attempt";
const PAGE = 60;

export function Timeline({ snap }: { snap: Snapshot }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [count, setCount] = useState(PAGE);
  const [at, setAt] = useState<string>();
  const all = useMemo(() => snap.entries.filter((e) => (filter === "all" ? inHistory(e) : e.kind === filter)), [snap, filter]);
  const days = useMemo(() => {
    const m = new Map<string, Entry[]>();
    for (const e of all.slice(0, count)) {
      const d = e.created.slice(0, 10);
      m.set(d, [...(m.get(d) ?? []), e]);
    }
    return [...m];
  }, [all, count]);

  // Long histories grow while scrolling instead of all at once.
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!end.current || count >= all.length) return;
    const o = new IntersectionObserver((x) => x[0].isIntersecting && setCount((c) => c + PAGE), { rootMargin: "800px" });
    o.observe(end.current);
    return () => o.disconnect();
  }, [count, all.length]);

  // The ribbon is also a scrubber: a step there scrolls to its row here.
  const jump = (e: Entry) => {
    const i = all.findIndex((x) => x.id === e.id);
    if (i < 0) setFilter("all");
    setCount((c) => Math.max(c, (i < 0 ? snap.entries.indexOf(e) : i) + 20));
    setAt(e.id);
    setTimeout(() => document.querySelector(`[data-from="time-${CSS.escape(e.id)}"]`)?.scrollIntoView({ block: "center", behavior: document.documentElement.dataset.motion === "reduced" ? "auto" : "smooth" }), 60);
  };

  return (
    <Page title="History" actions={<div className="acts">{snap.entries.some(inHistory) && <Button icon={History} title="Go back in time (T)" onClick={() => set({ travel: true })}>Go back in time</Button>}<Segmented label="Show" value={filter} onChange={(f) => (setFilter(f), setCount(PAGE))} options={[{ value: "all", label: "All" }, { value: "change", label: "Changes" }, { value: "decision", label: "Decisions" }, { value: "attempt", label: "Tried" }]} /></div>}>
      <Ribbon snap={snap} at={at} onPick={jump} />
      {!all.length && <Empty title="Nothing here yet">Changes, decisions and failed ideas appear as soon as an agent writes them down.</Empty>}
      {days.map(([day, list]) => (
        <section className="day" key={day}>
          <h2><b>{dayName(list[0].created)}</b><span>{new Date(`${day}T12:00`).toLocaleDateString("en", daysAgo(list[0].created) < 7 ? { month: "long", day: "numeric" } : { weekday: "long" })}</span></h2>
          <div>
            <AnimatePresence initial={false}>
              {list.map((e) => (
                <motion.div key={e.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.move}>
                  <Row e={e} lit={at === e.id} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </section>
      ))}
      <div ref={end} style={{ height: 1 }} />
    </Page>
  );
}

const line = (e: Entry) => (e.kind === "decision" ? e.fields.choice || part.why(e) : e.kind === "attempt" ? part.failed(e) || part.what(e) : part.what(e));

function Row({ e, lit }: { e: Entry; lit: boolean }) {
  // Pictures are only fetched for rows that come near the screen.
  const ref = useRef<HTMLButtonElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!e.proof.length || near) return;
    const o = new IntersectionObserver((x) => x[0].isIntersecting && setNear(true), { rootMargin: "300px" });
    o.observe(ref.current!);
    return () => o.disconnect();
  }, [near, e.proof.length]);
  const shot = useProof(near ? e : undefined, "first-image")?.[0];
  const quiet = (e.status === "works" && !e.claimed) || e.kind === "attempt" || e.status === "decided";
  return (
    <button ref={ref} type="button" className={`line ${e.status === "undone" ? "undone" : ""}`} data-from={`time-${e.id}`} data-lit={lit || undefined} onClick={() => open(e.id, "time")}>
      <motion.span className="sign" key={e.status} initial={e.status === "undone" ? { rotate: 300 } : { scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} transition={spring.move}><Mark e={e} /></motion.span>
      <span className="grow">
        <b>{e.title}</b>
        <span className="soft clip"><Inline text={line(e).split("\n")[0]} /></span>
        <small>{!quiet && <Status entry={e} />}{[e.agent && agentName(e.agent), new Date(e.created).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })].filter(Boolean).join(", ")}</small>
      </span>
      {shot && <motion.img src={shot.url} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} />}
    </button>
  );
}
