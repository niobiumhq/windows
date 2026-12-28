import { AnimatePresence, motion, useReducedMotionConfig } from "motion/react";
import { ArrowLeft, ArrowRight, ChevronLeft, Film as FilmIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { radius, spring } from "../lib/motion";
import { open, set, toast, useStore } from "../lib/store";
import { locale, t, tn } from "../lib/i18n";
import { agentName, dayName, daysAgo, inHistory, part } from "../lib/text";
import type { Entry, Snapshot } from "../lib/types";
import { Film } from "../parts/Film";
import { type Cell, Track } from "../parts/Line";
import { Inline } from "../parts/Markdown";
import { Picture, useProof } from "../parts/Proof";
import { Button, Mark, Status, useDialog } from "../parts/ui";

/** The project's past, one day behind the other, and the film made from it. */
export function Travel({ snap }: { snap: Snapshot }) {
  const on = useStore((s) => s.travel);
  const empty = !snap.entries.some(inHistory);
  useEffect(() => {
    if (!on || !empty) return;
    set({ travel: null });
    toast(t("Nothing has happened yet. The first change will show up here."), "plain");
  }, [on, empty]);
  return <AnimatePresence>{on && !empty && <Days key="days" snap={snap} start={on.day} filmFirst={on.film} />}</AnimatePresence>;
}

/** How many days stand behind the one you look at. */
const DEEP = 3;
/** `d` is how far a day is from you: 0 is right here, above 0 is further back, below 0 has passed you. */
const depth = (d: number) => (d < 0 ? { scale: 1.12, y: 72, opacity: 0 } : { scale: 1 - d * 0.07, y: d * -32, opacity: d > DEEP - 1 ? 0 : 1 });

function Days({ snap, start, filmFirst }: { snap: Snapshot; start?: string; filmFirst?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const covered = useStore((s) => !!s.detail);
  const calm = useReducedMotionConfig();
  // Oldest first, like the line on Home.
  const days = useMemo(() => {
    const m = new Map<string, Entry[]>();
    for (const e of snap.entries.filter(inHistory).reverse()) m.set(e.created.slice(0, 10), [...(m.get(e.created.slice(0, 10)) ?? []), e]);
    return [...m];
  }, [snap]);
  const [[at, way], go] = useState<[number, number]>(() => [Math.max(0, start ? days.findIndex(([d]) => d === start) : days.length - 1), -1]);
  const [film, setFilm] = useState(!!filmFirst);
  const here = Math.min(at, days.length - 1);
  const [key, list] = days[here];
  const to = (i: number) => i !== here && i >= 0 && i < days.length && go([i, Math.sign(i - here)]);
  const close = () => set({ travel: null });
  useDialog(ref, close);
  const when = new Date(`${key}T12:00`);
  const most = Math.max(...days.map(([, l]) => l.length));
  const cells = days.map(([d, l]): Cell => ({ key: d, shape: "bar", h: 0.25 + (0.75 * l.length) / most, say: `${dayName(l[0].created)}, ${tn(l.length, "{n} step", "{n} steps")}` }));

  return (
    <>
      <motion.div className="full-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.quick} aria-hidden />
      <motion.div ref={ref} className="full night" role="dialog" aria-modal aria-label={t("Back in time")} tabIndex={-1} inert={covered} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.quick}
        onKeyDown={(x) => {
          if (film || (x.target as HTMLElement).closest("input")) return;
          if (x.key === "ArrowLeft") (x.preventDefault(), to(here - 1));
          if (x.key === "ArrowRight") (x.preventDefault(), to(here + 1));
        }}>
        <div className="full-in">
          <header className="topbar">
            <Button tone="quiet" icon={ChevronLeft} onClick={close}>{t("Back to today")}</Button>
            <span className="grow" />
            <Button icon={FilmIcon} aria-pressed={film} onClick={() => setFilm(!film)}>{film ? t("Back to the days") : t("Make a film")}</Button>
          </header>
          {film ? (
            <div className="cinema"><h2 className="sr">{t("Your film")}</h2><Film snap={snap} /></div>
          ) : (
            <div className="past">
              <div className="when">
                <h2>
                  <span>{daysAgo(list[0].created) < 7 ? dayName(list[0].created) : when.toLocaleDateString(locale(), { weekday: "long" })}</span>
                  <b aria-hidden>
                    <AnimatePresence mode="popLayout" initial={false} custom={way}>
                      <motion.i key={key} custom={way} variants={{ in: (w: number) => ({ y: calm ? 0 : w * 40, opacity: 0 }), on: { y: 0, opacity: 1 }, out: (w: number) => ({ y: calm ? 0 : w * -40, opacity: 0 }) }} initial="in" animate="on" exit="out" transition={spring.move}>{when.getDate()}</motion.i>
                    </AnimatePresence>
                  </b>
                  <span>{when.toLocaleDateString(locale(), { month: "long", year: "numeric" })}<span className="sr">, {when.getDate()}</span></span>
                </h2>
                <p className="hint" role="status">{t("Day {at} of {of}", { at: here + 1, of: days.length })}</p>
                <div className="acts">
                  <Button icon={ArrowLeft} disabled={here <= 0} onClick={() => to(here - 1)}>{t("Earlier day")}</Button>
                  <Button icon={ArrowRight} disabled={here >= days.length - 1} onClick={() => to(here + 1)}>{t("Later day")}</Button>
                </div>
              </div>
              <div className="stack">
                <AnimatePresence custom={way} initial={false}>
                  {days.slice(Math.max(0, here - DEEP), here + 1).map(([d, l], i, near) => {
                    const back = near.length - 1 - i;
                    return (
                      <motion.div
                        key={d}
                        className="slab"
                        inert={back > 0}
                        aria-hidden={back > 0 || undefined}
                        custom={way}
                        variants={{ in: (w: number) => (calm ? { opacity: 0 } : depth(w > 0 ? -1 : DEEP)), out: (w: number) => (calm ? { opacity: 0 } : depth(w > 0 ? DEEP : -1)) }}
                        initial="in"
                        animate={depth(back)}
                        exit="out"
                        transition={spring.glide}
                        style={{ zIndex: days.indexOf(near[i]), borderRadius: radius[5] }}
                      >
                        <Day list={l} before={days.slice(0, days.indexOf(near[i])).flatMap(([, x]) => x)} />
                        <motion.i className="dusk" aria-hidden initial={false} animate={{ opacity: back && 0.4 + back * 0.2 }} transition={spring.glide} />
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
              <Track cells={cells} at={here} label={t("Days of the project")} onPick={to} />
            </div>
          )}
        </div>
      </motion.div>
    </>
  );
}

/** One day: what the project looked like, and what happened. */
function Day({ list, before }: { list: Entry[]; before: Entry[] }) {
  const own = list.findLast((e) => e.proof.length > 0);
  // A day without a picture still looked like something: like the last picture before it.
  const pictured = own ?? before.findLast((e) => e.proof.length > 0 && e.status !== "undone");
  const shot = useProof(pictured, "first-image")?.[0];
  return (
    <div className="then" data-pictured={!!shot || undefined}>
      {shot && <div className="pane"><Picture url={shot.url!} alt={t("How it looked: {title}", { title: pictured!.title })} />{!own && <small>{t("Last picture, {day}", { day: dayName(pictured!.created) })}</small>}</div>}
      <div className="then-list">{[...list].reverse().map((e) => <Then key={e.id} e={e} />)}</div>
    </div>
  );
}

function Then({ e }: { e: Entry }) {
  const line = e.kind === "decision" ? (e.fields.choice ? t("You chose: {choice}", { choice: e.fields.choice }) : part.why(e)) : e.kind === "attempt" ? part.failed(e) || part.what(e) : part.what(e);
  return (
    <button type="button" className={`line ${e.status === "undone" ? "undone" : ""}`} data-from={`travel-${e.id}`} onClick={() => open(e.id, "travel")}>
      <span className="sign"><Mark e={e} /></span>
      <span className="grow">
        <b>{e.title}</b>
        <span className="soft"><Inline text={line.split("\n")[0]} /></span>
        <small><Status entry={e} />{e.agent && agentName(e.agent)}</small>
      </span>
    </button>
  );
}
