import { AnimatePresence, motion } from "motion/react";
import { History } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { call } from "../lib/api";
import { spring } from "../lib/motion";
import { act, open, refresh, set, useStore } from "../lib/store";
import { agentName, dayName, daysAgo, part, plural } from "../lib/text";
import type { Audit, Entry, Snapshot } from "../lib/types";
import { Inline } from "../parts/Markdown";
import { useProof } from "../parts/Proof";
import { inHistory, Ribbon } from "../parts/Ribbon";
import { Button, CopyButton, Empty, Mark, Page, Segmented, Status, useKeys, letGo } from "../parts/ui";

type Filter = "all" | "change" | "decision" | "attempt";
const PAGE = 60;

export function Timeline({ snap }: { snap: Snapshot }) {
  const audit = useStore((s) => s.audit);
  const [filter, setFilter] = useState<Filter>("all");
  const [count, setCount] = useState(PAGE);
  const [at, setAt] = useState<string>();
  const [kb, setKb] = useState(-1);
  const all = useMemo(() => snap.entries.filter((e) => (filter === "all" ? inHistory(e) : e.kind === filter)), [snap, filter]);
  const visible = useMemo(() => all.slice(0, count), [all, count]);
  const focusedId = kb >= 0 && kb < visible.length ? visible[kb].id : null;
  const free = () => !document.querySelector("[aria-modal]");
  useKeys({
    j: () => free() && visible.length && (letGo(), setKb((i) => Math.min(visible.length - 1, i + 1))),
    ArrowDown: () => free() && visible.length && (letGo(), setKb((i) => Math.min(visible.length - 1, i + 1))),
    k: () => free() && visible.length && (letGo(), setKb((i) => Math.max(0, i < 0 ? 0 : i - 1))),
    ArrowUp: () => free() && visible.length && (letGo(), setKb((i) => Math.max(0, i < 0 ? 0 : i - 1))),
    Enter: () => free() && focusedId && open(focusedId, "time"),
  });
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
      {audit && <HistoryNotes audit={audit} snap={snap} />}
      {!all.length && <Empty title="Nothing here yet">Changes, decisions and failed ideas appear as soon as an agent writes them down.</Empty>}
      {days.map(([day, list]) => (
        <section className="day" key={day}>
          <h2><b>{dayName(list[0].created)}</b><span>{new Date(`${day}T12:00`).toLocaleDateString("en", daysAgo(list[0].created) < 7 ? { month: "long", day: "numeric" } : { weekday: "long" })}</span></h2>
          <div>
            <AnimatePresence initial={false}>
              {list.map((e) => (
                <motion.div key={e.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.move}>
                  <Row e={e} lit={at === e.id} focused={e.id === focusedId} />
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

function Row({ e, lit, focused }: { e: Entry; lit: boolean; focused?: boolean }) {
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
    <button ref={ref} type="button" className={`line ${e.status === "undone" ? "undone" : ""} ${focused ? "kb-focus" : ""}`} data-from={`time-${e.id}`} data-lit={lit || undefined} onClick={() => open(e.id, "time")}>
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

/** Non-protective reminders (missing notes, older checks) live calmly in History instead of crowding Home. */
function HistoryNotes({ audit, snap }: { audit: Audit; snap: Snapshot }) {
  if (!audit.missing.length && !audit.stale.length) return null;
  const m = audit.missing;
  const list = m.slice(0, 20).map((x) => `- ${x.hash.slice(0, 10)} ${x.title}`).join("\n");
  return (
    <section className="worth">
      <h2>Notes to tidy up</h2>
      <ul>
        {m.length > 0 && (
          <li>
            <div>
              <span className="grow"><b>{plural(m.length, "change has", "changes have")} no notes</b><span className="soft">“{m[0].title}”{m.length > 1 ? ` and ${m.length - 1} more` : ""}. An agent may have skipped the skill.</span></span>
              <span className="acts">
                <Button size="small" onClick={async () => { for (const x of m) await call("dismiss", { path: snap.root, key: x.hash }); await refresh(); }}>It was me</Button>
                <CopyButton size="small" label="Ask for notes" text={() => call<string>("helper_prompt", { kind: "missing", detail: list })} />
              </span>
            </div>
          </li>
        )}
        {audit.stale.map((s) => {
          const e = snap.entries.find((x) => x.id === s.id);
          if (!e) return null;
          return (
            <li key={`stale-${s.id}`}>
              <div>
                <span className="grow"><b>Does “{e.title}” still work?</b><span className="soft">You tested it, but “{s.by[0]}”{s.by.length > 1 ? ` and ${s.by.length - 1} more` : ""} changed the same files later.</span></span>
                <span className="acts">
                  <Button size="small" onClick={() => void act("recheck", { id: e.id }, "Back on your list to check.")}>Check again</Button>
                  <Button size="small" tone="accent" onClick={() => void act("still_works", { id: e.id })}>Still works</Button>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
