import { AnimatePresence, motion, useInView } from "motion/react";
import { Bell, FileCode2, FileImage, History, LightbulbOff, Maximize2, OctagonMinus, Redo2, Undo2, Waypoints, X, type LucideIcon } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { spring } from "../../../ui/src/lib/motion";
import { file } from "../links";
import { markOf } from "../marks";
import type { Lang, Text } from "../text/type";
import { Button, Logo, Mark, Windows } from "./ui";

type Name = keyof Text["ask"]["items"];

/** The questions people have. Each answer is a small working scene, and opens the real screen. */
export function Ask({ t: all, lang }: { t: Text; lang: Lang }) {
  const t = all.ask;
  const [shown, setShown] = useState<Name>("away");
  const big = useRef<HTMLDialogElement>(null);
  const tile = (k: Name, icon: LucideIcon, scene: ReactNode) => (
    <Tile k={k} t={t} icon={icon} open={() => { setShown(k); big.current?.showModal(); }}>{scene}</Tile>
  );
  return (
    <section className="ask wrap">
      <header>
        <h2 className="display">{t.title}</h2>
        <p className="lead">{t.lead}</p>
      </header>
      <div className="tiles">
        <div>
          {tile("undo", History, <Undo t={all} />)}
          {tile("why", Waypoints, <Why t={all} />)}
        </div>
        <div>
          {tile("away", Bell, <Toast t={t} />)}
          {tile("lines", OctagonMinus, <Rule t={t} />)}
          {tile("tried", LightbulbOff, <Tried t={all} />)}
        </div>
      </div>
      <dialog ref={big} className="peek" aria-label={t.items[shown].title} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <div>
          <header><h3>{t.items[shown].title}</h3><Button icon={X} onClick={() => big.current?.close()}>{t.close}</Button></header>
          <picture>
            <source media="(prefers-color-scheme: light)" srcSet={file(`shots/${shown}-${lang}-light.webp`)} />
            <img src={file(`shots/${shown}-${lang}-dark.webp`)} alt={t.items[shown].text} width={1800} height={1200} loading="lazy" />
          </picture>
          <p className="hint">{t.sample}</p>
        </div>
      </dialog>
    </section>
  );
}

function Tile({ k, t, icon: Icon, open, children }: { k: Name; t: Text["ask"]; icon: LucideIcon; open: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  return (
    <article className="tile" data-tile={k} data-seen={seen || undefined} ref={ref}>
      <div className="scene">{children}</div>
      <div className="says-what">
        <Icon size={24} strokeWidth={1.5} aria-hidden />
        <h3>{t.items[k].title}</h3>
        <p>{t.items[k].text}</p>
        <button type="button" className="look" aria-label={`${t.open}: ${t.items[k].title}`} onClick={open}><Maximize2 size={16} strokeWidth={1.75} aria-hidden />{t.open}</button>
      </div>
    </article>
  );
}

/** One change steps out of the row. The ones above it don't move. */
function Undo({ t }: { t: Text }) {
  const [out, setOut] = useState(false);
  const { take, bring, taken } = t.ask;
  return (
    <>
      <ol className="rows">
        {t.past.days.slice(0, 4).map((d, i) => (
          <motion.li key={d.n} data-out={(i === 2 && out) || undefined} initial={false} animate={{ x: i === 2 && out ? 24 : 0 }} transition={spring.move}>
            <Mark name={markOf(d.who)} size={20} />
            <span className="grow"><b>{d.title}</b><small>{d.n} {d.month}</small></span>
            {i === 2 && <Button icon={out ? Redo2 : Undo2} onClick={() => setOut(!out)}>{out ? bring : take}</Button>}
          </motion.li>
        ))}
      </ol>
      <p className="told" role="status">
        <AnimatePresence>{out && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.quick}>{taken}</motion.span>}</AnimatePresence>
      </p>
    </>
  );
}

function Why({ t }: { t: Text }) {
  const [night, paper] = [t.desk.checks[0], t.past.days[1]];
  return (
    <div className="roots">
      <p className="file"><FileCode2 size={20} strokeWidth={1.5} aria-hidden />style.css</p>
      <ul>
        <li><Mark name="antigravity" size={20} /><span><b>{night.title}</b><small>{night.what}</small></span></li>
        <li><Mark name="claude" size={20} /><span><b>{paper.title}</b><small>{paper.text}</small></span></li>
      </ul>
    </div>
  );
}

/** A corner of the Windows desktop, with the message the app really sends. */
function Toast({ t }: { t: Text["ask"] }) {
  return (
    <div className="corner">
      <div className="toast">
        <p><Logo size={16} />Niobium</p>
        <b>Bean Garden</b>
        <span>{t.toast}</span>
      </div>
      <div className="taskbar" aria-hidden><i><Windows size={20} /></i><i className="lit"><Logo size={24} /></i><time>18:42</time></div>
    </div>
  );
}

function Rule({ t }: { t: Text["ask"] }) {
  return (
    <div className="ruled">
      <p>{t.rule}</p>
      <span><FileImage size={16} strokeWidth={1.75} aria-hidden />{t.crossed}</span>
    </div>
  );
}

function Tried({ t }: { t: Text }) {
  const [why, second, whySecond] = t.ask.failed;
  return (
    <ul className="fell">
      <li><b>{t.past.days[2].title}</b><small>{why}</small></li>
      <li><b>{second}</b><small>{whySecond}</small></li>
    </ul>
  );
}
