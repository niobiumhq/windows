import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronLeft, Rocket, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { call, isDesktop } from "../lib/api";
import { spring } from "../lib/motion";
import { act, complain, refresh, set, toast, useStore } from "../lib/store";
import { agentName, options, part, plural, steps, waiting } from "../lib/text";
import type { Entry, Snapshot } from "../lib/types";
import { Sides, Steps, WentWrong } from "../parts/Answer";
import { Inline, Markdown } from "../parts/Markdown";
import { useProof } from "../parts/Proof";
import { Button, CopyButton, IconButton, Tick, useDialog } from "../parts/ui";

type SummaryItem = { kind: "works" | "failed" | "decided" | "note"; title: string; detail?: string };

export function CheckIn({ snap }: { snap: Snapshot }) {
  const on = useStore((s) => s.checkin);
  return <AnimatePresence>{on && <Walkthrough key="checkin" snap={snap} />}</AnimatePresence>;
}

function Walkthrough({ snap }: { snap: Snapshot }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = () => set({ checkin: false });
  useDialog(ref, close);

  const [queue] = useState<Entry[]>(() => [
    ...snap.entries.filter(waiting).reverse(),
    ...snap.entries.filter((e) => e.kind === "decision" && e.status === "open").reverse(),
  ]);
  const [idx, setIdx] = useState(0);
  const [failing, setFailing] = useState(false);
  const [note, setNote] = useState("");
  const [log, setLog] = useState<SummaryItem[]>([]);
  const [busy, setBusy] = useState(false);
  const launchTool = useStore((s) => s.settings.launchTool);

  const cur = queue[idx];
  const done = idx >= queue.length;

  const advance = (item?: SummaryItem) => {
    if (item) setLog((l) => [...l, item]);
    setFailing(false);
    setIdx((i) => i + 1);
  };

  const markWorks = async () => {
    if (!cur || busy) return;
    setBusy(true);
    const r = await act("verdict", { id: cur.id, works: true });
    setBusy(false);
    if (r) advance({ kind: "works", title: cur.title });
  };

  const pickDecision = async (choice: string) => {
    if (!cur || busy) return;
    setBusy(true);
    const r = await act("decide", { id: cur.id, choice });
    setBusy(false);
    if (r) advance({ kind: "decided", title: cur.title, detail: choice });
  };

  const addNote = async () => {
    if (!note.trim()) return;
    const text = note.trim();
    const r = await act("add_note", { text });
    if (r) {
      setLog((l) => [...l, { kind: "note", title: text }]);
      setNote("");
      toast("Note added to your check-in.", "plain");
    }
  };

  const handoff = useMemo(() => {
    const lines = ["Check-in summary from Niobium:", ""];
    const failed = log.filter((x) => x.kind === "failed");
    const decided = log.filter((x) => x.kind === "decided");
    const notes = log.filter((x) => x.kind === "note");
    const works = log.filter((x) => x.kind === "works");
    if (failed.length) {
      lines.push("Didn't work (please fix first):");
      for (const f of failed) lines.push(`- ${f.title}`);
      lines.push("");
    }
    if (decided.length) {
      lines.push("Decisions made:");
      for (const d of decided) lines.push(`- ${d.title}: ${d.detail}`);
      lines.push("");
    }
    if (notes.length) {
      lines.push("Notes for you:");
      for (const n of notes) lines.push(`- ${n.title}`);
      lines.push("");
    }
    if (works.length) {
      lines.push(`Confirmed working (${works.length}): ${works.map((w) => w.title).join(", ")}.`);
      lines.push("");
    }
    lines.push("Please read niobium/STATE.md, niobium/RULES.md, any waiting notes and new decisions, then continue.");
    return lines.join("\n");
  }, [log]);

  const launch = async () => {
    try {
      await navigator.clipboard.writeText(handoff).catch(() => {});
      await call("launch_agent", { path: snap.root, tool: launchTool });
      toast("Prompt copied and agent opened.", "ok");
    } catch (e) {
      complain(e);
    }
  };

  return (
    <>
      <motion.div className="full-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.quick} aria-hidden />
      <motion.div ref={ref} className="full" role="dialog" aria-modal aria-label="Guided check-in" tabIndex={-1} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={spring.open}>
        <div className="full-in">
          <div className="full-page checkin-page">
            {!done && cur ? (
              <motion.div key={cur.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={spring.move}>
                <div className="checkin-bar">
                  <span>Step {idx + 1} of {queue.length}</span>
                  <div className="checkin-track"><i style={{ width: `${((idx + 1) / queue.length) * 100}%` }} /></div>
                  <Button size="small" tone="quiet" onClick={() => advance()}>Skip for now</Button>
                </div>
                {cur.kind === "change" ? (
                  <ChangeStep e={cur} failing={failing} setFailing={setFailing} onFailed={() => advance({ kind: "failed", title: cur.title })} />
                ) : (
                  <DecisionStep e={cur} busy={busy} onPick={(c) => void pickDecision(c)} />
                )}
              </motion.div>
            ) : (
              <motion.div className="checkin-done" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={spring.move}>
                <Tick size={84} />
                <h2 className="huge">All checked in</h2>
                <p className="lead soft">{log.length ? `You went through ${plural(log.length, "item")}. Add any final thought, then hand this message to your next agent.` : "Nothing was waiting. You can still leave a thought for your next agent."}</p>
                <div className="checkin-note">
                  <input className="field" placeholder="Add a quick note for the next agent (optional)" value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void addNote()} />
                  <Button disabled={!note.trim()} onClick={() => void addNote()}>Add note</Button>
                </div>
                <section className="sheet checkin-summary">
                  <pre tabIndex={0} aria-label="Message for your agent">{handoff}</pre>
                </section>
                <div className="acts">
                  <CopyButton size="big" label="Copy message for agent" text={handoff} />
                  {isDesktop && launchTool && <Button size="big" icon={Rocket} onClick={() => void launch()}>Open {launchTool}</Button>}
                  <Button size="big" tone="quiet" onClick={() => (void refresh(), close())}>Done</Button>
                </div>
              </motion.div>
            )}
          </div>
          {!done && cur && cur.kind === "change" && !failing && (
            <motion.div className="dock glass" initial={{ opacity: 0, y: 40, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%" }} transition={spring.move}>
              <Button size="big" tone="quiet" onClick={() => setFailing(true)}>Doesn't work</Button>
              <Button size="big" tone="ok" icon={Check} disabled={busy} onClick={() => void markWorks()}>Works</Button>
            </motion.div>
          )}
          <div className="edge" aria-hidden />
          <motion.button type="button" className="back glass" aria-label="Close check-in" whileTap={{ scale: 0.95 }} transition={spring.press} onClick={close}><ChevronLeft size={19} strokeWidth={2.4} aria-hidden />Home</motion.button>
          <IconButton label="Close" icon={X} className="more glass" onClick={close} />
        </div>
      </motion.div>
    </>
  );
}

function ChangeStep({ e, failing, setFailing, onFailed }: { e: Entry; failing: boolean; setFailing: (v: boolean) => void; onFailed: () => void }) {
  const proof = useProof(e);
  const shot = proof?.find((i) => i.kind === "image");
  return (
    <div className="checkin-card">
      <span className="checkin-pill">Change to check · {agentName(e.agent)}</span>
      <h2 className="title">{e.title}</h2>
      {part.what(e) && <div className="lead soft"><Markdown text={part.what(e)} /></div>}
      {shot && <img className="checkin-shot" src={shot.url} alt="Screenshot from the agent" />}
      {failing ? (
        <WentWrong e={e} back={() => setFailing(false)} sent={onFailed} />
      ) : (
        <Steps list={steps(part.check(e))} />
      )}
    </div>
  );
}

function DecisionStep({ e, busy, onPick }: { e: Entry; busy: boolean; onPick: (choice: string) => void }) {
  const opts = options(e);
  return (
    <div className="checkin-card">
      <span className="checkin-pill">Decision · {agentName(e.agent)}</span>
      <h2 className="title">{e.title}</h2>
      {part.why(e) && <div className="lead soft"><Markdown text={part.why(e)} /></div>}
      <div className="versus">
        {opts.map((o) => (
          <div key={o.name} className="option">
            <h3>{o.name}</h3>
            <Sides o={o} />
            <span className="grow" />
            <Button size="big" tone="accent" disabled={busy} onClick={() => onPick(o.name)}>Choose this</Button>
          </div>
        ))}
      </div>
      {part.advice(e) && <p className="hint"><b>{agentName(e.agent)} suggests:</b> <Inline text={part.advice(e)} /></p>}
    </div>
  );
}
