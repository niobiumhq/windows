import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronLeft, Rocket } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { call, isDesktop } from "../lib/api";
import { spring } from "../lib/motion";
import { act, complain, refresh, set, toast, useStore } from "../lib/store";
import { lang, t, tn } from "../lib/i18n";
import { agentName, ago, options, part, steps, waiting } from "../lib/text";
import type { Entry, Snapshot } from "../lib/types";
import { clearSteps, Sides, Steps, WentWrong } from "../parts/Answer";
import { Inline, Markdown } from "../parts/Markdown";
import { Picture, useProof } from "../parts/Proof";
import { Button, CopyButton, Tick, useDialog } from "../parts/ui";

type SummaryItem = { id?: string; kind: "works" | "failed" | "decided" | "note"; title: string; detail?: string; instead?: string };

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
    if (r) {
      clearSteps(cur.id);
      advance({ id: cur.id, kind: "works", title: cur.title });
    }
  };

  const pickDecision = async (choice: string, why = "") => {
    if (!cur || busy) return;
    setBusy(true);
    const r = await act("decide", { id: cur.id, choice, why });
    setBusy(false);
    if (r) advance({ id: cur.id, kind: "decided", title: cur.title, detail: why ? `${choice} (${why})` : choice });
  };

  const addNote = async () => {
    if (!note.trim()) return;
    const text = note.trim();
    const r = await act("add_note", { text });
    if (r) {
      setLog((l) => [...l, { kind: "note", title: text }]);
      setNote("");
      toast(t("Note added to your check-in."), "plain");
    }
  };

  const activeLog = useMemo(() => {
    const byId = new Map(snap.entries.map((e) => [e.id, e]));
    return log.filter((item) => {
      if (!item.id) return true;
      const e = byId.get(item.id);
      if (!e) return false;
      if (item.kind === "works") return e.status === "works";
      if (item.kind === "failed") return e.status === "failed";
      if (item.kind === "decided") return e.status === "decided";
      return true;
    });
  }, [log, snap.entries]);

  const code = lang();
  const handoff = useMemo(() => {
    const copy = {
      en: {
        head: "Check-in summary from Niobium:",
        failed: "Didn't work (please fix first):",
        instead: "try instead",
        decided: "Decisions made:",
        notes: "Notes for you:",
        works: (n: number, list: string) => `Confirmed working (${n}): ${list}.`,
        tail: "Use the niobium-context skill and continue.",
      },
      pl: {
        head: "Podsumowanie przeglądu z Niobium:",
        failed: "Nie działa (popraw najpierw):",
        instead: "spróbuj zamiast tego",
        decided: "Podjęte decyzje:",
        notes: "Notatki dla Ciebie:",
        works: (n: number, list: string) => `Potwierdzone jako działające (${n}): ${list}.`,
        tail: "Użyj skilla niobium-context i kontynuuj.",
      },
      de: {
        head: "Zusammenfassung aus Niobium:",
        failed: "Funktioniert nicht (bitte zuerst beheben):",
        instead: "stattdessen probieren",
        decided: "Getroffene Entscheidungen:",
        notes: "Notizen für dich:",
        works: (n: number, list: string) => `Als funktionierend bestätigt (${n}): ${list}.`,
        tail: "Nutze den Skill niobium-context und mach weiter.",
      },
      es: {
        head: "Resumen del repaso en Niobium:",
        failed: "No funciona (corrige esto primero):",
        instead: "prueba en su lugar",
        decided: "Decisiones tomadas:",
        notes: "Notas para ti:",
        works: (n: number, list: string) => `Confirmado que funciona (${n}): ${list}.`,
        tail: "Usa el skill niobium-context y continúa.",
      },
    }[code];
    const lines = [copy.head, ""];
    const failed = activeLog.filter((x) => x.kind === "failed");
    const decided = activeLog.filter((x) => x.kind === "decided");
    const notes = activeLog.filter((x) => x.kind === "note");
    const works = activeLog.filter((x) => x.kind === "works");
    if (failed.length) {
      lines.push(copy.failed);
      for (const f of failed) {
        const why = f.detail ? `: ${f.detail}` : "";
        const tryInstead = f.instead ? ` (${copy.instead}: ${f.instead})` : "";
        lines.push(`- ${f.title}${why}${tryInstead}`);
      }
      lines.push("");
    }
    if (decided.length) {
      lines.push(copy.decided);
      for (const d of decided) lines.push(`- ${d.title}: ${d.detail}`);
      lines.push("");
    }
    if (notes.length) {
      lines.push(copy.notes);
      for (const n of notes) lines.push(`- ${n.title}`);
      lines.push("");
    }
    if (works.length) {
      lines.push(copy.works(works.length, works.map((w) => w.title).join(", ")));
      lines.push("");
    }
    lines.push(copy.tail);
    return lines.join("\n");
  }, [activeLog, code]);

  const launch = async () => {
    try {
      await navigator.clipboard.writeText(handoff).catch(() => Promise.reject(new Error(t("Couldn't copy the request, so the tool wasn't opened. Try again."))));
      await call("launch_agent", { path: snap.root, tool: launchTool });
      toast(t("Prompt copied and agent opened."), "ok");
    } catch (e) {
      complain(e);
    }
  };

  return (
    <>
      <motion.div className="full-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.quick} aria-hidden />
      <motion.div ref={ref} className="full" role="dialog" aria-modal aria-label={t("Guided check-in")} tabIndex={-1} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={spring.open}>
        <div className="full-in">
          <header className="topbar">
            <Button tone="quiet" icon={ChevronLeft} aria-label={t("Close check-in")} title={`${t("Back to {place}", { place: t("Home") })} (Esc)`} onClick={close}>{t("Home")}</Button>
            <div className="legs" role="img" aria-label={done ? t("Everything is answered") : t("Step {at} of {of}", { at: idx + 1, of: queue.length })}>{queue.map((q, i) => <i key={q.id} data-state={i < idx ? "past" : i === idx ? "now" : undefined} />)}</div>
            {done ? <span /> : <Button tone="quiet" onClick={() => advance()}>{t("Skip for now")}</Button>}
          </header>
          <div className="full-page">
            {!done && cur ? (
              <motion.div key={cur.id} className="full-body checkin" initial={{ opacity: 0, x: 32 }} animate={{ opacity: 1, x: 0 }} transition={spring.move}>
                {cur.kind === "change" ? (
                  <ChangeStep e={cur} failing={failing} setFailing={setFailing} onFailed={(info) => advance({ id: cur.id, kind: "failed", title: cur.title, detail: info.reason, instead: info.instead })} />
                ) : (
                  <DecisionStep e={cur} busy={busy} onPick={(c, why) => void pickDecision(c, why)} />
                )}
              </motion.div>
            ) : (
              <motion.div className="checkin-done" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={spring.move}>
                <Tick size={96} />
                <h2 className="huge">{t("All checked in")}</h2>
                <p className="lead soft">{activeLog.length ? tn(activeLog.length, "You went through {n} item. Add any final thought, then hand this message to your next agent.", "You went through {n} items. Add any final thought, then hand this message to your next agent.") : t("Nothing was waiting. You can still leave a thought for your next agent.")}</p>
                <div className="checkin-note">
                  <input className="field" placeholder={t("Add a quick note for the next agent (optional)")} value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void addNote()} />
                  <Button disabled={!note.trim()} onClick={() => void addNote()}>{t("Add note")}</Button>
                </div>
                <section className="sheet checkin-summary">
                  <pre tabIndex={0} aria-label={t("Message for your agent")}>{handoff}</pre>
                </section>
                <div className="acts">
                  <CopyButton size="big" label={t("Copy message for agent")} text={handoff} />
                  {isDesktop && launchTool && <Button size="big" icon={Rocket} onClick={() => void launch()}>{t("Open {tool}", { tool: launchTool })}</Button>}
                  <Button size="big" tone="quiet" onClick={() => (void refresh(), close())}>{t("Done")}</Button>
                </div>
              </motion.div>
            )}
          </div>
          {!done && cur && cur.kind === "change" && !failing && (
            <motion.div className="dock glass" initial={{ opacity: 0, y: 40, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%" }} transition={spring.move}>
              <Button size="big" tone="quiet" onClick={() => setFailing(true)}>{t("Doesn't work")}</Button>
              <Button size="big" tone="ok" icon={Check} disabled={busy} onClick={() => void markWorks()}>{t("Works")}</Button>
            </motion.div>
          )}
        </div>
      </motion.div>
    </>
  );
}

function ChangeStep({ e, failing, setFailing, onFailed }: { e: Entry; failing: boolean; setFailing: (v: boolean) => void; onFailed: (info: { reason: string; instead: string }) => void }) {
  const proof = useProof(e);
  const shot = proof?.find((i) => i.kind === "image");
  return (
    <div className={shot ? "with-shot" : undefined}>
      <div>
        <p className="hint">{agentName(e.agent)}, {ago(e.created)}</p>
        <h2 className="huge">{e.title}</h2>
        {part.what(e) && <div className="lead soft"><Markdown text={part.what(e)} /></div>}
        {failing ? <WentWrong e={e} promptAfter={false} back={() => setFailing(false)} sent={onFailed} /> : <Steps id={e.id} list={steps(part.check(e))} />}
      </div>
      {shot && <div className="pane"><Picture url={shot.url!} alt={t("Screenshot from the agent")} /></div>}
    </div>
  );
}

function DecisionStep({ e, busy, onPick }: { e: Entry; busy: boolean; onPick: (choice: string, why?: string) => void }) {
  const opts = options(e);
  const [own, setOwn] = useState("");
  const [why, setWhy] = useState("");
  return (
    <div>
      <p className="hint">{t("{agent} asks", { agent: agentName(e.agent) })}</p>
      <h2 className="huge">{e.title}</h2>
      {part.why(e) && <div className="lead soft"><Markdown text={part.why(e)} /></div>}
      <div className="versus">
        {opts.map((o) => (
          <div key={o.name} className="option">
            <h3>{o.name}</h3>
            <Sides o={o} />
            <span className="grow" />
            <Button size="big" disabled={busy} onClick={() => onPick(o.name, why.trim())}>{t("Choose this")}</Button>
          </div>
        ))}
        <div className="option own">
          <textarea rows={3} placeholder={t("Or something else, in your own words")} aria-label={t("Your own answer")} value={own} onChange={(x) => setOwn(x.target.value)} />
          <span className="grow" />
          <Button size="big" tone="accent" disabled={busy || !own.trim()} onClick={() => onPick(own.trim(), why.trim())}>{t("Decide")}</Button>
        </div>
      </div>
      <input className="field" aria-label={t("Your reason")} placeholder={t("Optional. It helps future you, and every agent.")} value={why} onChange={(x) => setWhy(x.target.value)} />
      {part.advice(e) && <p className="hint"><b>{t("{agent} suggests", { agent: agentName(e.agent) })}:</b> <Inline text={part.advice(e)} /></p>}
    </div>
  );
}
