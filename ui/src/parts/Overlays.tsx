import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Check, CircleAlert, Clock, FileText, Film, History, FolderOpen, House, Library, ListTodo, Minus, MoonStar, Settings2, Share, SquarePen, X, type LucideIcon } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { radius, spring } from "../lib/motion";
import { act, complain, dropToast, get, go, open, refresh, saveSettings, set, useStore } from "../lib/store";
import { call } from "../lib/api";
import { KIND, statusText } from "../lib/text";
import { lang, msg, t } from "../lib/i18n";
import type { Entry, Snapshot } from "../lib/types";
import { pickProject } from "../screens/Setup";
import { PastedPreview, usePasteImage, type PastedImage } from "./Answer";
import { IconButton, Mark, useDialog, Button } from "./ui";

/** Every short message appears in one place, above everything else. */
export function Island() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="island" role="status" aria-live="polite">
      <AnimatePresence mode="popLayout">
        {toasts.map((x) => (
          <motion.div key={x.id} layout className={x.details?.length ? "tall" : ""} style={{ borderRadius: radius[4] }} initial={{ opacity: 0, y: -32, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -16, scale: 0.97, transition: spring.quick }} transition={spring.move}>
            {x.tone === "ok" && <Check size={16} strokeWidth={2} className="ok" aria-hidden />}
            {x.tone === "bad" && <CircleAlert size={16} strokeWidth={1.75} className="bad" aria-hidden />}
            <span>{x.text}{!!x.details?.length && <small>{x.details.slice(0, 3).join(", ")}</small>}</span>
            {x.undo && <button type="button" onClick={() => (dropToast(x.id), void x.undo!())}>{t("Take back")}</button>}
            {x.tone === "bad" && <IconButton label={t("Close")} icon={X} onClick={() => dropToast(x.id)} />}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

const Veil = ({ close, clear }: { close: () => void; clear?: boolean }) => <motion.div className={`veil ${clear ? "clear" : ""}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={close} />;

type Hit = { key: string; group: string; mark: ReactNode; title: string; sub?: string; run: () => void };

function fold(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ł/g, "l");
}

export function Finder({ snap }: { snap: Snapshot }) {
  const on = useStore((s) => s.palette);
  return <AnimatePresence>{on && [<Veil key="v" close={() => set({ palette: false })} />, <Find key="f" snap={snap} />]}</AnimatePresence>;
}

function Find({ snap }: { snap: Snapshot }) {
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const dark = document.documentElement.dataset.theme === "dark";
  const close = () => set({ palette: false });
  useDialog(ref, close);
  const index = useMemo(() => snap.entries.map((e) => ({ e, title: fold(e.title), text: fold(e.sections.map((s) => s.body).join(" ")) })), [snap]);

  const hits = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const cmd = (key: string, group: string, Icon: LucideIcon, title: string, run: () => void): Hit => ({ key, group, mark: <Icon size={20} strokeWidth={1.75} aria-hidden />, title, run });
    const commands: Hit[] = [
      cmd("home", msg("Go to"), House, t("Home"), () => go("home")),
      cmd("roadmap", "Go to", ListTodo, t("Plan"), () => go("roadmap")),
      cmd("timeline", "Go to", Clock, t("History"), () => go("timeline")),
      cmd("memory", "Go to", Library, t("Memory"), () => go("memory")),
      cmd("travel", "Go to", History, t("Go back in time"), () => set({ palette: false, travel: {} })),
      cmd("rules", "Go to", Minus, t("Red lines"), () => (set({ memory: "rules" }), go("memory"))),
      cmd("graveyard", "Go to", Library, t("Ideas that didn't work"), () => (set({ memory: "graveyard" }), go("memory"))),
      cmd("thoughts", "Go to", Library, t("Thoughts"), () => (set({ memory: "thoughts" }), go("memory"))),
      cmd("files", "Go to", FileText, t("Files"), () => go("files")),
      cmd("share", "Go to", Share, t("Share, the project summary"), () => go("share")),
      cmd("film", "Go to", Film, t("Build film"), () => set({ palette: false, travel: { film: true } })),
      cmd("settings", "Go to", Settings2, t("Settings and model planner"), () => go("settings")),
      cmd("thought", msg("Do"), SquarePen, t("Write a thought"), () => set({ palette: false, thought: true })),
      cmd("theme", "Do", MoonStar, dark ? t("Use light appearance") : t("Use dark appearance"), () => (saveSettings({ theme: dark ? "light" : "dark" }), close())),
      cmd("open", "Do", FolderOpen, t("Open another project"), () => (close(), void pickProject())),
    ];
    if (!words.length) return commands;
    const c = commands.filter((h) => words.every((w) => fold(h.title).includes(w)));
    const score = (x: (typeof index)[number]) => words.reduce((n, w) => (n < 0 ? n : x.title.startsWith(w) ? n + 4 : x.title.includes(w) ? n + 3 : x.text.includes(w) ? n + 1 : -99), 0);
    const found = index
      .map((x) => [score(x), x.e] as [number, Entry])
      .filter((x) => x[0] > 0)
      .sort((a, b) => b[0] - a[0])
      .slice(0, 30)
      .map(([, e]): Hit => ({ key: e.id, group: msg("In your project"), mark: <Mark e={e} />, title: e.title, sub: `${t(KIND[e.kind])}, ${lang() === "de" ? statusText(e) : statusText(e).toLocaleLowerCase()}`, run: () => open(e.id) }));
    return [...c, ...found];
  }, [q, index, dark]);

  const cur = Math.min(at, hits.length - 1);
  // The braces matter: newer browser engines return a promise here.
  useEffect(() => {
    ref.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [cur]);
  return (
    <motion.div ref={ref} className="finder glass" role="dialog" aria-modal aria-label={t("Find anything")} initial={{ opacity: 0, scale: 0.96, y: -8, x: "-50%" }} animate={{ opacity: 1, scale: 1, y: 0, x: "-50%" }} exit={{ opacity: 0, scale: 0.97, x: "-50%", transition: { duration: 0.12 } }} transition={spring.open}>
      <input
        data-autofocus
        role="combobox"
        aria-expanded
        aria-controls="hits"
        aria-activedescendant={hits[cur] && `hit-${cur}`}
        aria-label={t("Find anything")}
        placeholder={t("Find anything")}
        value={q}
        onChange={(e) => (setQ(e.target.value), setAt(0))}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") (e.preventDefault(), setAt((cur + 1) % Math.max(hits.length, 1)));
          if (e.key === "ArrowUp") (e.preventDefault(), setAt((cur - 1 + hits.length) % Math.max(hits.length, 1)));
          if (e.key === "Enter") hits[cur]?.run();
        }}
      />
      <ul id="hits" role="listbox" aria-label={t("Results")}>
        {hits.map((h, i) => (
          <li key={h.key} id={`hit-${i}`} role="option" aria-selected={i === cur} data-group={h.group !== hits[i - 1]?.group ? t(h.group) : undefined} onPointerMove={() => i !== cur && setAt(i)} onClick={h.run}>
            {h.mark}
            <span className="grow clip">{h.title}</span>
            {h.sub && <small>{h.sub}</small>}
          </li>
        ))}
      </ul>
      {!hits.length && <p className="none">{t("Nothing matches “{q}”.", { q })}</p>}
    </motion.div>
  );
}

/** Grows out of the pen in the sidebar. What you send leaves upwards, like a message. */
export function Composer() {
  const on = useStore((s) => s.thought);
  return <AnimatePresence>{on && [<Veil key="v" clear close={() => set({ thought: false })} />, <Write key="w" />]}</AnimatePresence>;
}

function Write() {
  const ref = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const paste = usePasteImage();
  const close = () => set({ thought: false });
  useDialog(ref, close);
  const send = async () => {
    const body = text.trim() || (paste.image ? t("Screenshot attached") : "");
    if (!body) return;
    const r = await act("add_note", { text: body }, t("Sent. Your next agent reads it first."));
    if (r) {
      if (paste.image && r.id) {
        const path = get().snap?.root;
        if (path) {
          await call("attach_proof", { path, id: r.id, name: paste.image.name, data: paste.image.base64 }).catch(complain);
          await refresh();
        }
      }
      paste.clear();
      close();
    }
  };
  return (
    <motion.div ref={ref} role="dialog" aria-modal aria-label={t("A thought for the next agent")} className="composer glass" onPaste={paste.onPaste} initial={{ opacity: 0, scale: 0.9, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: -16, transition: spring.quick }} transition={spring.move}>
      <h2>{t("To the next agent")}</h2>
      <PastedPreview image={paste.image} clear={paste.clear} />
      <ThoughtField autoFocus text={text} setText={setText} hasImage={!!paste.image} send={() => void send()} />
    </motion.div>
  );
}

export function ThoughtField({ text, setText, send, autoFocus, hasImage }: { text: string; setText: (t: string) => void; send: () => void; autoFocus?: boolean; hasImage?: boolean; image?: PastedImage | null }) {
  const ready = !!text.trim() || !!hasImage;
  return (
    <div className="write">
      <textarea
        data-autofocus={autoFocus || undefined}
        rows={1}
        aria-label={t("Your thought")}
        placeholder={t("What did you notice? (Ctrl+V pastes a screenshot)")}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), send())}
      />
      <motion.button type="button" aria-label={t("Send")} disabled={!ready} animate={{ scale: ready ? 1 : 0.8, opacity: ready ? 1 : 0.35 }} whileTap={{ scale: 0.88 }} transition={spring.pop} onClick={send}>
        <ArrowUp size={16} strokeWidth={2} aria-hidden />
      </motion.button>
    </div>
  );
}

export function Confirm() {
  const ask = useStore((s) => s.ask);
  return <AnimatePresence>{ask && <Question key="ask" {...ask} />}</AnimatePresence>;
}

function Question({ title, text, yes, run }: { title: string; text: string; yes: string; run: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = () => set({ ask: null });
  useDialog(ref, close);
  return (
    <motion.div className="confirm-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.quick}>
      <div ref={ref} className="confirm glass" role="alertdialog" aria-modal aria-label={title} tabIndex={-1}>
        <h2>{title}</h2>
        <p className="soft">{text}</p>
        <div className="acts">
          <Button data-autofocus onClick={close}>{t("Keep it")}</Button>
          <Button tone="accent" onClick={() => (close(), run())}>{yes}</Button>
        </div>
      </div>
    </motion.div>
  );
}
