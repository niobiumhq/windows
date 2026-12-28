import { AnimatePresence, motion } from "motion/react";
import { RotateCcw, Undo2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { asError, call } from "../lib/api";
import { spring } from "../lib/motion";
import { complain, get, refresh, toast, useStore } from "../lib/store";
import { fromCore, lang, msg, t, tn } from "../lib/i18n";
import type { Entry, UndoPlan } from "../lib/types";
import { Button, CopyButton } from "./ui";

const EFFECT = { back: msg("goes back to how it was"), gone: msg("is removed"), returns: msg("comes back") };

/** Preview first, then one button. Never a surprise. */
export function UndoPanel({ entry, onDone }: { entry: Entry; onDone?: () => void }) {
  const redo = entry.status === "undone";
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<UndoPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const revision = useStore((s) => s.snap?.revision);

  const load = useCallback(async () => {
    try {
      setPlan(await call<UndoPlan>("undo_plan", { path: get().snap?.root, id: entry.id, redo }));
    } catch (e) {
      setPlan({ possible: false, already_undone: false, files: [], commits: 0, blocked: asError(e) });
    }
  }, [entry.id, redo]);
  useEffect(() => {
    if (open) void load();
  }, [open, load, revision]);

  const run = async (cmd: string, args: object, done: string) => {
    setBusy(true);
    try {
      await call(cmd, { path: get().snap?.root, ...args });
      await refresh();
      if (cmd === "undo") {
        toast(done);
        setOpen(false);
        onDone?.();
      } else {
        toast(done);
        await load();
      }
    } catch (e) {
      complain(e);
      await load();
    }
    setBusy(false);
  };

  const b = plan?.blocked;
  return (
    <div>
      <AnimatePresence mode="popLayout" initial={false}>
        {!open ? (
          <motion.div key="ask" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Button size="small" icon={redo ? RotateCcw : Undo2} onClick={() => setOpen(true)}>
              {redo ? t("Bring it back") : t("Undo this change")}
            </Button>
          </motion.div>
        ) : (
          <motion.div key="plan" className={`slip ${b ? "wait" : ""}`} initial={{ opacity: 0, scale: 0.97, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={spring.move}>
            {!plan ? (
              <p className="soft">{t("Looking at what would change…")}</p>
            ) : b ? (
              <div className="plan">
                <div>
                  <h4>{redo ? t("This can't be brought back right now") : t("This can't be undone right now")}</h4>
                  <p>{fromCore(b.message)}</p>
                </div>
                {!!b.details?.length && <Files names={b.details} />}
                <div className="acts">
                  {b.code === "unsaved" && (
                    <Button size="small" tone="accent" disabled={busy} onClick={() => void run("save_work", { title: t("Save current work") }, t("Your current work is saved."))}>
                      {t("Save the current work first")}
                    </Button>
                  )}
                  {["overlap", "merge", "lfs", "submodule"].includes(b.code) && (
                    <CopyButton size="small" label={t("Copy a request for your agent")} text={() => call<string>("helper_prompt", { kind: "conflict", detail: `“${entry.title}” (${entry.id})`, lang: lang() })} />
                  )}
                  {b.code === "busy" && <Button size="small" onClick={() => void load()}>{t("Try again")}</Button>}
                  <Button size="small" tone="quiet" onClick={() => setOpen(false)}>{t("Close")}</Button>
                </div>
              </div>
            ) : (
              <div className="plan">
                <div>
                  <h4>{redo ? tn(plan.files.length, "{n} file will change", "{n} files will change") : tn(plan.files.length, "{n} file will go back to how it was before", "{n} files will go back to how they were before")}</h4>
                  <p className="soft">{t("Everything newer stays. This is saved as a new step, so you can turn it around again.")}</p>
                </div>
                <ul className="names">
                  {plan.files.slice(0, 6).map((f) => (
                    <li key={f.path}>
                      <span className="mono">{f.path}</span>
                      <span>{redo && f.effect === "back" ? t("gets this change again") : t(EFFECT[f.effect])}</span>
                    </li>
                  ))}
                  {plan.files.length > 6 && <li>{t("and {n} more", { n: plan.files.length - 6 })}</li>}
                </ul>
                <div className="acts">
                  <Button size="small" tone="accent" data-autofocus disabled={busy} onClick={() => void run("undo", { id: entry.id, redo }, redo ? t("It's back. Please check it again.") : t("Undone. The project is as it was before this change."))}>
                    {busy ? t("One moment…") : redo ? t("Bring it back") : t("Undo this change")}
                  </Button>
                  <Button size="small" tone="quiet" onClick={() => setOpen(false)}>{t("Keep it")}</Button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Files({ names }: { names: string[] }) {
  return (
    <ul className="names mono">
      {names.slice(0, 5).map((d) => <li key={d}>{d}</li>)}
      {names.length > 5 && <li>{t("and {n} more", { n: names.length - 5 })}</li>}
    </ul>
  );
}
