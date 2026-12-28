import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { Check, Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { call } from "../lib/api";
import { radius, spring } from "../lib/motion";
import { act, get, open, toast, useStore } from "../lib/store";
import { suggest } from "../lib/planner";
import { agentName, ago, part, plan, SIZE, typeName, waiting } from "../lib/text";
import type { Entry, Snapshot } from "../lib/types";
import { Button, Fold, IconButton, Mark, Moves, Page, Segmented, Status, useCopy, useKeys, letGo } from "../parts/ui";
import { Kinds } from "./Detail";

export function Roadmap({ snap }: { snap: Snapshot }) {
  const p = plan(snap);
  const now = [...p.doing, ...p.check];
  const [order, setOrder] = useState(p.todo.map((t) => t.id));
  const [all, setAll] = useState(false);
  const [kb, setKb] = useState<number>(-1);
  const live = p.todo.map((t) => t.id).join();
  useEffect(() => setOrder(live ? live.split(",") : []), [live]);
  const byId = new Map(p.todo.map((t) => [t.id, t]));
  const visible = [...now, ...order.map((id) => byId.get(id)).filter((x): x is Entry => !!x), ...p.done.slice(0, all ? 500 : 5)];
  const focusedId = kb >= 0 && kb < visible.length ? visible[kb].id : null;
  const free = () => !document.querySelector("[aria-modal]");
  useKeys({
    j: () => free() && visible.length && (letGo(), setKb((i) => Math.min(visible.length - 1, i + 1))),
    ArrowDown: () => free() && visible.length && (letGo(), setKb((i) => Math.min(visible.length - 1, i + 1))),
    k: () => free() && visible.length && (letGo(), setKb((i) => Math.max(0, i < 0 ? 0 : i - 1))),
    ArrowUp: () => free() && visible.length && (letGo(), setKb((i) => Math.max(0, i < 0 ? 0 : i - 1))),
    Enter: () => free() && focusedId && open(focusedId, "plan"),
    Delete: () => free() && focusedId && void act("delete_entry", { id: focusedId }, "Removed from the plan."),
  });
  const save = (ids: string[]) => ids.join() !== live && void act("reorder", { ids });
  const shift = (i: number, d: number) => {
    const n = [...order];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    setOrder(n);
    save(n);
  };
  const total = now.length + p.todo.length + p.done.length;

  return (
    <Page title="Plan" actions={total > 0 && <p className="tally" aria-label={`${p.done.length} of ${total} done`}><em><b>{p.done.length}</b> of {total} done</em><span aria-hidden>{[...p.done, ...now, ...p.todo].slice(0, 60).map((t, i) => <motion.i key={t.id} className={t.status} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...spring.move, delay: Math.min(i, 20) * 0.012 }} />)}</span></p>}>
      {now.length > 0 && (
        <section className="part">
          <h2>Now</h2>
          {now.map((t) => <Row key={t.id} t={t} focused={t.id === focusedId} />)}
        </section>
      )}
      <section className="part">
        <h2>Next</h2>
        {order.length > 0 && (
          <Reorder.Group axis="y" values={order} onReorder={setOrder} as="ul">
            <AnimatePresence initial={false}>
              {order.map((id, i) => {
                const t = byId.get(id);
                return t && <Drag key={id} t={t} focused={t.id === focusedId} root={snap.root} onDrop={() => save(order)} shift={(d) => shift(i, d)} first={i === 0} last={i === order.length - 1} />;
              })}
            </AnimatePresence>
          </Reorder.Group>
        )}
        <Add none={!order.length} />
      </section>
      {p.done.length > 0 && (
        <section className="part">
          <h2>Done</h2>
          {p.done.slice(0, all ? 500 : 5).map((t) => <Row key={t.id} t={t} focused={t.id === focusedId} />)}
          {p.done.length > 5 && !all && <button type="button" className="link" onClick={() => setAll(true)}>Show all {p.done.length}</button>}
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
        <input placeholder={none ? "What should happen next?" : "Add to the plan"} aria-label="New task" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void add()} />
        {title.trim() && <motion.span initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={spring.pop}><Button tone="accent" onClick={() => void add()}>Add</Button></motion.span>}
      </div>
      <Fold open={!!title.trim()}>
        <div className="how">
          <Segmented label="Size" value={size} onChange={setSize} options={(["S", "M", "L"] as const).map((s) => ({ value: s, label: SIZE[s] }))} />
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
    setTimeout(() => void act("edit_task", { id: t.id, status: done ? "todo" : "done" }, done ? "Back in the plan." : "Marked as done.").then((r) => r || setOn(done)), 220);
  };
  return (
    <button type="button" className="tick" role="checkbox" aria-checked={on} aria-label={`Done: ${t.title}`} onClick={flip}>
      <AnimatePresence initial={false}>{on && <motion.span initial={{ scale: 0.2 }} animate={{ scale: 1 }} exit={{ scale: 0.2, opacity: 0 }} transition={spring.pop}><Check size={12} strokeWidth={3} aria-hidden /></motion.span>}</AnimatePresence>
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
        {t.status === "doing" ? `${agentName(t.agent)} is working on it` : t.status === "done" && !t.claimed ? `Finished${t.agent ? ` by ${agentName(t.agent)}` : ""}, ${ago(t.created)}` : [part.wrong(t) && t.status === "todo" && "Second try", SIZE[t.size || "M"], typeName(t.type), s && s.profile.name].filter(Boolean).join(", ")}
      </small>
    </span>
  );
}

function Row({ t, focused }: { t: Entry; focused?: boolean }) {
  return (
    <div className={`task ${focused ? "kb-focus" : ""}`}>
      {t.status === "done" || t.status === "needs-check" ? <Ring t={t} /> : <Mark e={t} size={20} />}
      <button type="button" className="line" data-from={`plan-${t.id}`} onClick={() => open(t.id, "plan")}><Info t={t} />{(t.status !== "done" || t.claimed) && <Status entry={t} />}</button>
      <IconButton label={`Delete “${t.title}”`} title="Delete task" icon={Trash2} className="row-del" onClick={() => void act("delete_entry", { id: t.id }, "Removed from the plan.")} />
    </div>
  );
}

function Drag({ t, focused, root, onDrop, shift, first, last }: { t: Entry; focused?: boolean; root: string; onDrop: () => void; shift: (d: number) => void; first: boolean; last: boolean }) {
  const controls = useDragControls();
  const [copied, copy] = useCopy(() => call<string>("start_prompt", { path: root, id: t.id }).catch((x) => (toast(x.message, "bad"), "")), () => toast("Start prompt copied. Paste it into your agent.", "plain"));
  return (
    <Reorder.Item value={t.id} dragListener={false} dragControls={controls} onDragEnd={onDrop} className={`task task-row ${focused ? "kb-focus" : ""}`} style={{ borderRadius: radius[3] }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} whileDrag={{ scale: 1.01, boxShadow: "var(--float)", backgroundColor: "var(--level-3)", zIndex: 3 }} transition={spring.move}>
      <Ring t={t} />
      <button type="button" className="line" data-from={`plan-${t.id}`} onClick={() => open(t.id, "plan")}><Info t={t} /></button>
      <IconButton label={`Copy the start prompt for “${t.title}”`} title="Copy start prompt" icon={copied ? Check : Copy} className={first ? "stay" : ""} onClick={() => void copy()} />
      <IconButton label={`Delete “${t.title}”`} title="Delete task" icon={Trash2} className="row-del" onClick={() => void act("delete_entry", { id: t.id }, "Removed from the plan.")} />
      <span className="grip" title="Drag to change the order" onPointerDown={(e) => controls.start(e)}><GripVertical size={16} strokeWidth={1.75} aria-hidden /></span>
      <Moves first={first} last={last} onUp={() => shift(-1)} onDown={() => shift(1)} name={t.title} />
    </Reorder.Item>
  );
}
