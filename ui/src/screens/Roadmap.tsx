import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { Check, Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { call } from "../lib/api";
import { radius, spring } from "../lib/motion";
import { act, get, open, remove, toast, useStore } from "../lib/store";
import { suggest } from "../lib/planner";
import { fromCore, lang, t as tr } from "../lib/i18n";
import { agentName, ago, part, plan, SIZE, typeName, waiting } from "../lib/text";
import type { Entry, Snapshot } from "../lib/types";
import { Button, Fold, IconButton, Mark, Moves, Page, Segmented, Status, useCopy, useKeys, letGo } from "../parts/ui";
import { Kinds } from "./Detail";

export function Roadmap({ snap }: { snap: Snapshot }) {
  const p = plan(snap);
  const now = [...p.doing, ...p.check];
  const [order, setOrder] = useState(p.todo.map((t) => t.id));
  const orderRef = useRef(order);
  const [all, setAll] = useState(false);
  const [kb, setKb] = useState<number>(-1);
  const live = p.todo.map((t) => t.id).join();
  useEffect(() => {
    const next = live ? live.split(",") : [];
    orderRef.current = next;
    setOrder(next);
  }, [live]);
  const byId = new Map(p.todo.map((t) => [t.id, t]));
  const orderedIds = [...order.filter((id) => byId.has(id)), ...p.todo.map((t) => t.id).filter((id) => !order.includes(id))];
  const visible = [...now, ...orderedIds.map((id) => byId.get(id)!), ...p.done.slice(0, all ? 500 : 5)];
  const focused = kb >= 0 && kb < visible.length ? visible[kb] : null;
  const focusedId = focused?.id ?? null;
  const free = () => !document.querySelector("[aria-modal]");
  useKeys({
    j: () => free() && visible.length && (letGo(), setKb((i) => Math.min(visible.length - 1, i + 1))),
    ArrowDown: () => free() && visible.length && (letGo(), setKb((i) => Math.min(visible.length - 1, i + 1))),
    k: () => free() && visible.length && (letGo(), setKb((i) => Math.max(0, i < 0 ? 0 : i - 1))),
    ArrowUp: () => free() && visible.length && (letGo(), setKb((i) => Math.max(0, i < 0 ? 0 : i - 1))),
    Enter: () => free() && focusedId && open(focusedId, "plan"),
    Delete: () => free() && focused && remove(focused, tr("Removed from the plan.")),
  });
  const save = (ids: string[]) => ids.join() !== live && void act("reorder", { ids });
  const reorder = (ids: string[]) => {
    orderRef.current = ids;
    setOrder(ids);
  };
  const shift = (i: number, d: number) => {
    const n = [...orderedIds];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    reorder(n);
    save(n);
  };
  const total = now.length + p.todo.length + p.done.length;

  return (
    <Page title={tr("Plan")} actions={total > 0 && <p className="tally" aria-label={tr("{done} of {total} done", { done: p.done.length, total })}><em><b>{p.done.length}</b> / {total} {tr("done")}</em><span aria-hidden>{[...p.done, ...now, ...p.todo].slice(0, 60).map((t, i) => <motion.i key={t.id} className={t.status} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...spring.move, delay: Math.min(i, 20) * 0.012 }} />)}</span></p>}>
      {now.length > 0 && (
        <section className="part">
          <h2>{tr("Now")}</h2>
          {now.map((t) => <Row key={t.id} t={t} focused={t.id === focusedId} />)}
        </section>
      )}
      <section className="part">
        <h2>{tr("Next")}</h2>
        {orderedIds.length > 0 && (
          <Reorder.Group axis="y" values={orderedIds} onReorder={reorder} as="ul">
            <AnimatePresence initial={false}>
              {orderedIds.map((id, i) => {
                const t = byId.get(id);
                return t && <Drag key={id} t={t} focused={t.id === focusedId} root={snap.root} onDrop={() => save(orderRef.current)} shift={(d) => shift(i, d)} first={i === 0} last={i === orderedIds.length - 1} />;
              })}
            </AnimatePresence>
          </Reorder.Group>
        )}
        <Add none={!orderedIds.length} />
      </section>
      {p.done.length > 0 && (
        <section className="part">
          <h2>{tr("Done")}</h2>
          {p.done.slice(0, all ? 500 : 5).map((t) => <Row key={t.id} t={t} focused={t.id === focusedId} />)}
          {p.done.length > 5 && !all && <button type="button" className="link" onClick={() => setAll(true)}>{tr("Show all {n}", { n: p.done.length })}</button>}
        </section>
      )}
    </Page>
  );
}

/** The last line of the list is always the next idea. */
function Add({ none }: { none: boolean }) {
  const [title, setTitle] = useState("");
  const [size, setSize] = useState<"S" | "M" | "L">("S");
  const [type, setType] = useState("ui");
  const add = async () => {
    if (title.trim() && (await act("add_task", { title, size, type }))) setTitle("");
  };
  return (
    <div className="adder" data-on={!!title.trim() || undefined}>
      <div>
        <Plus size={20} strokeWidth={1.75} aria-hidden />
        <input placeholder={none ? tr("What should happen next?") : tr("Add to the plan")} aria-label={tr("New task")} value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void add()} />
        {title.trim() && <motion.span initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={spring.pop}><Button tone="accent" onClick={() => void add()}>{tr("Add")}</Button></motion.span>}
      </div>
      <Fold open={!!title.trim()}>
        <div className="how">
          <Segmented label={tr("Size")} value={size} onChange={setSize} options={(["S", "M", "L"] as const).map((s) => ({ value: s, label: tr(SIZE[s]) }))} />
          <Kinds value={type} onChange={setType} />
        </div>
      </Fold>
    </div>
  );
}

/** Ticking the circle is the person's own act. Agents can only ask for a check. */
function Ring({ t }: { t: Entry }) {
  const done = t.status === "done" && !t.claimed;
  const [on, setOn] = useState(done);
  useEffect(() => setOn(done), [done]);
  const flip = () => {
    // Work that waits for a check is answered there, not ticked away.
    const check = t.status === "needs-check" && get().snap?.entries.find((c) => c.kind === "change" && c.task === t.id && waiting(c));
    if (check) return open(check.id, "plan");
    setOn(!on);
    setTimeout(() => void act("edit_task", { id: t.id, status: done ? "todo" : "done" }, done ? tr("Back in the plan.") : tr("Marked as done.")).then((r) => r || setOn(done)), 220);
  };
  return (
    <button type="button" className="tick" role="checkbox" aria-checked={on} aria-label={tr("Done: {title}", { title: t.title })} onClick={flip}>
      <AnimatePresence initial={false}>{on && <motion.span initial={{ scale: 0.88 }} animate={{ scale: 1 }} exit={{ scale: 0.88, opacity: 0 }} transition={spring.pop}><Check size={12} strokeWidth={3} aria-hidden /></motion.span>}</AnimatePresence>
    </button>
  );
}

function Info({ t }: { t: Entry }) {
  const profiles = useStore((x) => x.settings.profiles);
  const entries = useStore((x) => x.snap?.entries ?? []);
  const s = t.status === "todo" ? suggest(t, profiles, entries) : null;
  return (
    <span className="grow">
      <b>{t.title}</b>
      <small>
        {t.status === "doing" ? tr("{agent} is working on it", { agent: agentName(t.agent) }) : t.status === "done" && !t.claimed ? `${t.agent ? tr("Finished by {agent}", { agent: agentName(t.agent) }) : tr("Finished")}, ${ago(t.fields.completed || t.created)}` : [part.wrong(t) && t.status === "todo" && tr("Second try"), tr(SIZE[t.size || "M"]), typeName(t.type), s && s.profile.name].filter(Boolean).join(", ")}
      </small>
    </span>
  );
}

function Row({ t, focused }: { t: Entry; focused?: boolean }) {
  return (
    <div className={`task ${focused ? "kb-focus" : ""}`}>
      {t.status === "done" || t.status === "needs-check" ? <Ring t={t} /> : <Mark e={t} size={20} />}
      <button type="button" className="line" data-from={`plan-${t.id}`} onClick={() => open(t.id, "plan")}><Info t={t} />{(t.status !== "done" || t.claimed) && <Status entry={t} />}</button>
      <IconButton label={tr("Delete “{title}”", { title: t.title })} title={tr("Delete task")} icon={Trash2} className="row-del" onClick={() => void act("delete_entry", { id: t.id }, tr("Removed from the plan."))} />
    </div>
  );
}

function Drag({ t, focused, root, onDrop, shift, first, last }: { t: Entry; focused?: boolean; root: string; onDrop: () => void; shift: (d: number) => void; first: boolean; last: boolean }) {
  const controls = useDragControls();
  const [copied, copy] = useCopy(() => call<string>("start_prompt", { path: root, id: t.id, lang: lang() }).catch((x) => (toast(fromCore(x.message), "bad"), "")), () => toast(tr("Start prompt copied. Paste it into your agent."), "plain"));
  return (
    <Reorder.Item value={t.id} dragListener={false} dragControls={controls} onDragEnd={onDrop} className={`task task-row ${focused ? "kb-focus" : ""}`} style={{ borderRadius: radius[3] }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} whileDrag={{ scale: 1.01, boxShadow: "var(--float)", backgroundColor: "var(--level-3)", zIndex: 3 }} transition={spring.move}>
      <Ring t={t} />
      <button type="button" className="line" data-from={`plan-${t.id}`} onClick={() => open(t.id, "plan")}><Info t={t} /></button>
      <IconButton label={tr("Copy the start prompt for “{title}”", { title: t.title })} title={tr("Copy start prompt")} icon={copied ? Check : Copy} className={first ? "stay" : ""} onClick={() => void copy()} />
      <IconButton label={tr("Delete “{title}”", { title: t.title })} title={tr("Delete task")} icon={Trash2} className="row-del" onClick={() => void act("delete_entry", { id: t.id }, tr("Removed from the plan."))} />
      <span className="grip" title={tr("Drag to change the order")} onPointerDown={(e) => controls.start(e)}><GripVertical size={16} strokeWidth={1.75} aria-hidden /></span>
      <Moves first={first} last={last} onUp={() => shift(-1)} onDown={() => shift(1)} name={t.title} />
    </Reorder.Item>
  );
}
