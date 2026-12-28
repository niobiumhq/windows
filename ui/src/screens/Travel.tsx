import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Film as FilmIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { spring } from "../lib/motion";
import { open, set, toast, useStore } from "../lib/store";
import { agentName, dayName, inHistory, part } from "../lib/text";
import type { Entry, Snapshot } from "../lib/types";
import { Film } from "../parts/Film";
import { Inline } from "../parts/Markdown";
import { useProof } from "../parts/Proof";
import { Button, Mark, Status, useDialog } from "../parts/ui";

/** The project's past, one day at a time, and the film made from it. */
export function Travel({ snap }: { snap: Snapshot }) {
  const on = useStore((s) => s.travel);
  const empty = !snap.entries.some(inHistory);
  useEffect(() => {
    if (!on || !empty) return;
    set({ travel: false });
    toast("Nothing has happened yet. The first change will show up here.", "plain");
  }, [on, empty]);
  return <AnimatePresence>{on && !empty && <Days key="days" snap={snap} />}</AnimatePresence>;
}

function Days({ snap }: { snap: Snapshot }) {
  const ref = useRef<HTMLDivElement>(null);
  const covered = useStore((s) => !!s.detail);
  const days = useMemo(() => {
    const m = new Map<string, Entry[]>();
    for (const e of snap.entries.filter(inHistory)) m.set(e.created.slice(0, 10), [...(m.get(e.created.slice(0, 10)) ?? []), e]);
    return [...m.values()];
  }, [snap]);
  const [at, setAt] = useState(0);
  const [film, setFilm] = useState(false);
  const day = days[Math.min(at, days.length - 1)];
  const close = () => set({ travel: false });
  useDialog(ref, close);
  const step = (d: number) => setAt((i) => Math.min(days.length - 1, Math.max(0, i + d)));
  const date = new Date(day[0].created).toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric" });

  return (
    <>
      <motion.div className="full-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.quick} aria-hidden />
      <motion.div ref={ref} className="full" role="dialog" aria-modal aria-label="Back in time" tabIndex={-1} inert={covered} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.quick}
        onKeyDown={(x) => {
          if ((x.target as HTMLElement).closest("input")) return;
          if (x.key === "ArrowLeft") (x.preventDefault(), step(1));
          if (x.key === "ArrowRight") (x.preventDefault(), step(-1));
        }}>
        <div className="full-in">
          <div className="full-page past">
            <header className="head">
              <div>
                <h2 className="title">{film ? "Your film" : dayName(day[0].created)}</h2>
                <p>{film ? "How your project grew, ready to share." : date}</p>
              </div>
              <div className="acts">
                <Button icon={FilmIcon} aria-pressed={film} onClick={() => setFilm(!film)}>{film ? "Back to the days" : "Make a film"}</Button>
                <Button tone="accent" onClick={close}>Back to today</Button>
              </div>
            </header>
            {film ? <Film snap={snap} /> : (
              <>
                <div className="daystep">
                  <Button icon={ArrowLeft} disabled={at >= days.length - 1} onClick={() => step(1)}>Earlier day</Button>
                  <span role="status">{days.length - Math.min(at, days.length - 1)} of {days.length}</span>
                  <Button icon={ArrowRight} disabled={at <= 0} onClick={() => step(-1)}>Later day</Button>
                </div>
                {day.map((e) => <Then key={e.id} e={e} />)}
              </>
            )}
          </div>
        </div>
      </motion.div>
    </>
  );
}

function Then({ e }: { e: Entry }) {
  const shot = useProof(e, "first-image")?.[0];
  const line = e.kind === "decision" ? (e.fields.choice ? `You chose: ${e.fields.choice}` : part.why(e)) : e.kind === "attempt" ? part.failed(e) || part.what(e) : part.what(e);
  return (
    <button type="button" className={`line then ${e.status === "undone" ? "undone" : ""}`} data-from={`travel-${e.id}`} onClick={() => open(e.id, "travel")}>
      <span className="sign"><Mark e={e} /></span>
      <span className="grow">
        <b>{e.title}</b>
        <span className="soft"><Inline text={line.split("\n")[0]} /></span>
        <small><Status entry={e} />{e.agent && agentName(e.agent)}</small>
      </span>
      {shot && <img src={shot.url} alt="" />}
    </button>
  );
}
