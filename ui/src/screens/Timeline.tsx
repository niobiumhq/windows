import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { call } from "../lib/api";
import { spring } from "../lib/motion";
import { act, open, refresh, useStore } from "../lib/store";
import { lang, locale, t, tn } from "../lib/i18n";
import { agentName, dayName, daysAgo, inHistory, part } from "../lib/text";
import type { Audit, Entry, Snapshot } from "../lib/types";
import { Inline } from "../parts/Markdown";
import { useProof } from "../parts/Proof";
import { Button, CopyButton, Empty, Later, Mark, Page, Segmented, Status, useKeys, letGo } from "../parts/ui";

type Filter = "all" | "change" | "decision" | "attempt";
const PAGE = 60;

export function Timeline({ snap }: { snap: Snapshot }) {
  const audit = useStore((s) => s.audit);
  const [filter, setFilter] = useState<Filter>("all");
  const [count, setCount] = useState(PAGE);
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

  const stale = useMemo(() => new Set(audit?.stale.map((s) => s.id)), [audit]);

  // Long histories grow while scrolling instead of all at once.
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!end.current || count >= all.length) return;
    const o = new IntersectionObserver((x) => x[0].isIntersecting && setCount((c) => c + PAGE), { rootMargin: "800px" });
    o.observe(end.current);
    return () => o.disconnect();
  }, [count, all.length]);

  return (
    <Page title={t("History")} actions={<Segmented label={t("Show")} value={filter} onChange={(f) => (setFilter(f), setCount(PAGE))} options={[{ value: "all", label: t("All") }, { value: "change", label: t("Changes") }, { value: "decision", label: t("Decisions") }, { value: "attempt", label: t("Tried") }]} />}>
      {audit && <HistoryNotes audit={audit} snap={snap} />}
      {!all.length && <Empty title={t("Nothing here yet")}>{t("Changes, decisions and failed ideas appear as soon as an agent writes them down.")}</Empty>}
      {days.map(([day, list]) => (
        <section className="day" key={day}>
          <h2><b>{dayName(list[0].created)}</b><span>{new Date(`${day}T12:00`).toLocaleDateString(locale(), daysAgo(list[0].created) < 7 ? { month: "long", day: "numeric" } : { weekday: "long" })}</span></h2>
          <div>
            <AnimatePresence initial={false}>
              {list.map((e) => (
                <motion.div key={e.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.move}>
                  <Row e={e} focused={e.id === focusedId} stale={stale.has(e.id)} />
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

function Row({ e, focused, stale }: { e: Entry; focused?: boolean; stale: boolean }) {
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
  const quiet = !stale && (e.status === "works" && !e.claimed) || (!stale && (e.kind === "attempt" || e.status === "decided"));
  return (
    <button ref={ref} type="button" className={`line ${e.status === "undone" ? "undone" : ""} ${focused ? "kb-focus" : ""}`} data-from={`time-${e.id}`} onClick={() => open(e.id, "time")}>
      <motion.span className="sign" key={e.status} initial={e.status === "undone" ? { rotate: 300 } : { scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} transition={spring.move}><Mark e={e} stale={stale} /></motion.span>
      <span className="grow">
        <b>{e.title}</b>
        <span className="soft clip"><Inline text={line(e).split("\n")[0]} /></span>
        <small>{!quiet && <Status entry={e} stale={stale} />}{[e.agent && agentName(e.agent), new Date(e.created).toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" })].filter(Boolean).join(", ")}</small>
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
    <div className="notes">
      {audit.stale.length > 0 && (
        <section>
          <h2>{t("Tested, then changed")}</h2>
          <ul>
            {audit.stale.map((s) => {
              const e = snap.entries.find((x) => x.id === s.id);
              return e && (
                <li key={s.id}>
                  <Later />
                  <span className="grow"><b>{t("Does “{title}” still work?", { title: e.title })}</b><span className="soft">{s.by.length > 1 ? t("You tested it, but “{title}” and {n} more changed the same files later.", { title: s.by[0], n: s.by.length - 1 }) : t("You tested it, but “{title}” changed the same files later.", { title: s.by[0] })}</span></span>
                  <span className="acts">
                    <Button size="small" onClick={() => void act("recheck", { id: e.id }, t("Back on your list to check."))}>{t("Check again")}</Button>
                    <Button size="small" tone="accent" onClick={() => void act("still_works", { id: e.id }, t("Good. It counts as tested again."))}>{t("Still works")}</Button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {m.length > 0 && (
        <section>
          <h2>{t("Without notes")}</h2>
          <ul>
            <li>
              <span className="grow"><b>{tn(m.length, "{n} change has no notes", "{n} changes have no notes")}</b><span className="soft">“{m[0].title}”{m.length > 1 ? " " + t("and {n} more", { n: m.length - 1 }) : ""}. {t("An agent may have skipped the skill.")}</span></span>
              <span className="acts">
                <Button size="small" onClick={async () => { for (const x of m) await call("dismiss", { path: snap.root, key: x.hash }); await refresh(); }}>{t("It was me")}</Button>
                <CopyButton size="small" label={t("Ask for notes")} text={() => call<string>("helper_prompt", { kind: "missing", detail: list, lang: lang() })} />
              </span>
            </li>
          </ul>
        </section>
      )}
    </div>
  );
}
