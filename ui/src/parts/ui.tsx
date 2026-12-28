import { AnimatePresence, type HTMLMotionProps, motion } from "motion/react";
import { Check, Copy, type LucideIcon } from "lucide-react";
import { type CSSProperties, type ReactNode, type RefObject, useEffect, useId, useRef, useState } from "react";
import { copyText } from "../lib/api";
import { radius, spring } from "../lib/motion";
import { statusText } from "../lib/text";
import { t } from "../lib/i18n";
import type { Entry } from "../lib/types";

type Tone = "accent" | "ok" | "bad" | "quiet" | "";
type Size = "big" | "small" | "";
type BtnProps = Omit<HTMLMotionProps<"button">, "children"> & { tone?: Tone; size?: Size; icon?: LucideIcon; children?: ReactNode };

export function Button({ tone = "", size = "", icon: Icon, className = "", children, ...p }: BtnProps) {
  return (
    <motion.button type="button" whileTap={p.disabled ? undefined : { scale: 0.97 }} transition={spring.press} className={`btn ${tone} ${size} ${className}`} {...p}>
      {Icon && <Icon size={16} strokeWidth={1.75} aria-hidden />}
      {children}
    </motion.button>
  );
}

export function IconButton({ label, icon: Icon, size = 16, className = "", ...p }: { label: string; icon: LucideIcon; size?: number } & HTMLMotionProps<"button">) {
  return (
    <motion.button type="button" aria-label={label} title={label} whileTap={{ scale: 0.92 }} transition={spring.press} className={`icon-btn ${className}`} {...p}>
      <Icon size={size} strokeWidth={1.75} aria-hidden />
    </motion.button>
  );
}

type Text = string | (() => Promise<string>);
export function useCopy(text: Text, onDone?: () => void) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    const v = typeof text === "string" ? text : await text().catch(() => "");
    if (!v) return;
    await copyText(v);
    setDone(true);
    onDone?.();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 2200);
  };
  return [done, copy] as const;
}

/** The button itself tells you that it worked. */
export function CopyButton({ text, label, tone = "accent", size = "", className = "", onDone }: { text: Text; label: string; tone?: Tone; size?: Size; className?: string; onDone?: () => void }) {
  const [done, copy] = useCopy(text, onDone);
  return (
    <Button tone={tone} size={size} className={`copy ${className}`} onClick={() => void copy()}>
      <span className="copy-size" aria-hidden><Copy size={16} />{label}</span>
      <AnimatePresence initial={false}>
        <motion.span key={String(done)} className="copy-face" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={spring.quick}>
          {done ? <Check size={16} strokeWidth={1.75} aria-hidden /> : <Copy size={16} strokeWidth={1.75} aria-hidden />}
          {done ? t("Copied") : label}
        </motion.span>
      </AnimatePresence>
      <span className="sr" role="status">{done ? t("Copied") : ""}</span>
    </Button>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  const id = useId();
  const move = (d: number) => {
    const i = options.findIndex((o) => o.value === value);
    onChange(options[(i + d + options.length) % options.length].value);
  };
  return (
    <div
      className="seg"
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => {
        const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        move(d);
        const g = e.currentTarget;
        requestAnimationFrame(() => g.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
      }}
    >
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-label={o.label} aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onChange(o.value)}>
          {o.value === value && <motion.i className="thumb" layoutId={id} transition={spring.quick} style={{ borderRadius: radius[2] }} />}
          <span>{o.label}{!!o.count && <small>{o.count}</small>}</span>
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className="switch" onClick={() => onChange(!on)}>
      <i />
    </button>
  );
}

/** A tick that draws itself. */
export function Tick({ size = 72 }: { size?: number }) {
  return (
    <motion.svg width={size} height={size} viewBox="0 0 72 72" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop} aria-hidden>
      <circle cx="36" cy="36" r="34" fill="var(--ok)" />
      <motion.path d="M22 37.5l9.5 9.5L50.5 27" fill="none" stroke="var(--on-ok)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.24, delay: 0.08, ease: [0.3, 0, 0.2, 1] }} />
    </motion.svg>
  );
}

/**
 * One small family of signs instead of a row of icons. The shape says what it
 * is, the fill says how far it got.
 */
export function Mark({ e, size = 20, stale }: { e: Entry; size?: number; stale?: boolean }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  let tone = "off";
  let body: ReactNode;
  if (e.kind === "decision") {
    tone = e.status === "open" ? "turn" : "ink";
    body = e.status === "open" ? <rect x="4.6" y="4.6" width="10.8" height="10.8" rx="2.6" transform="rotate(45 10 10)" {...s} /> : <rect x="4.4" y="4.4" width="11.2" height="11.2" rx="2.8" transform="rotate(45 10 10)" fill="currentColor" />;
  } else if (e.kind === "note") {
    body = <path d="M10 3.4c4 0 7 2.6 7 6s-3 6-7 6c-.8 0-1.6-.1-2.3-.3L4.4 16.6l.7-2.9C3.8 12.6 3 11.1 3 9.4c0-3.4 3-6 7-6z" {...s} />;
  } else if (stale) {
    // Tested, then changed: the tick is still there, but its circle is open.
    tone = "stale";
    body = <><path d="M16.6 7.2A7.2 7.2 0 1 1 12.8 3.4" {...s} /><path d="M7 10.2l2.2 2.2 4-4.6" {...s} /><circle cx="15.6" cy="4.4" r="2" fill="currentColor" /></>;
  } else if ((e.status === "works" || e.status === "done") && !e.claimed) {
    tone = "ok";
    body = <><circle cx="10" cy="10" r="8" fill="currentColor" /><path d="M6.7 10.3l2.3 2.3 4.3-4.9" {...s} stroke="var(--bg)" strokeWidth={2} /></>;
  } else if (e.status === "failed") {
    body = <><circle cx="10" cy="10" r="7.2" {...s} /><path d="M7.5 7.5l5 5M12.5 7.5l-5 5" {...s} /></>;
  } else if (e.status === "undone") {
    body = <><circle cx="10" cy="10" r="7.2" {...s} strokeDasharray="1 3.5" /><path d="M7 10h6" {...s} /></>;
  } else if (e.status === "todo") {
    body = <circle cx="10" cy="10" r="7.2" {...s} />;
  } else if (e.status === "doing") {
    tone = "ink";
    body = <><circle cx="10" cy="10" r="7.2" {...s} /><path d="M10 5.6a4.4 4.4 0 0 1 0 8.8z" fill="currentColor" /></>;
  } else {
    tone = e.claimed ? "stale" : "turn";
    body = <><circle cx="10" cy="10" r="7.2" {...s} strokeDasharray={e.claimed ? "3 3" : undefined} /><circle cx="10" cy="10" r="3" fill="currentColor" /></>;
  }
  return <svg className={`mark ${tone}`} width={size} height={size} viewBox="0 0 20 20" aria-hidden>{body}</svg>;
}

export function Status({ entry: e, stale }: { entry: Entry; stale?: boolean }) {
  const tone = e.claimed || stale ? "stale" : e.status === "needs-check" || e.status === "open" ? "turn" : e.status === "works" || e.status === "done" ? "ok" : e.status === "failed" ? "bad" : e.status === "doing" ? "ink" : "off";
  return <span className={`status ${tone}`}>{stale && !e.claimed ? t("Tested, then changed") : statusText(e)}</span>;
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <svg width="120" height="16" viewBox="0 0 120 16" aria-hidden><path d="M0 8h52M68 8h52" stroke="currentColor" strokeDasharray="2 4" opacity=".6" /><circle cx="60" cy="8" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}

/** Shown only when reading takes longer than a moment. */
export const Reading = ({ children }: { children: ReactNode }) => <div className="reading" aria-busy><i aria-hidden /><span>{children}</span></div>;

/** Opens in place and pushes what follows, so nothing jumps. */
export function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring.quick} style={{ overflow: "hidden" }}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A small menu that grows out of its button. */
export function Menu({ button, children, style, label, className = "" }: { button: (p: { "aria-expanded": boolean; "aria-haspopup": "menu"; onClick: () => void }) => ReactNode; children: ReactNode; style: CSSProperties; label: string; className?: string }) {
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const out = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOn(false);
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, [on]);
  return (
    <div ref={ref} className={`menu ${className}`} onKeyDown={(e) => e.key === "Escape" && on && (e.preventDefault(), setOn(false))}>
      {button({ "aria-expanded": on, "aria-haspopup": "menu", onClick: () => setOn(!on) })}
      <AnimatePresence>
        {on && (
          <motion.div className="pop glass" role="group" aria-label={label} style={style} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }} transition={spring.quick} onClick={() => setOn(false)}>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const FOCUSABLE = 'button:not(:disabled):not([tabindex="-1"]),input:not(:disabled):not([tabindex="-1"]),textarea,select,[tabindex="0"]';

/** Keeps the keyboard inside a dialog and gives focus back afterwards. */
const dialogs: HTMLElement[] = [];
/** The dialog on top that is still in use. One that is closing is inert and takes no keys. */
const topDialog = () => dialogs.findLast((d) => !d.inert);

export function useDialog(ref: RefObject<HTMLElement | null>, close: () => void) {
  const c = useRef(close);
  c.current = close;
  useEffect(() => {
    const el = ref.current;
    const before = document.activeElement as HTMLElement | null;
    if (!el) return;
    if (!el.contains(document.activeElement)) (el.querySelector<HTMLElement>("[data-autofocus]") ?? el).focus({ preventScroll: true });
    // Listens on the page, because focus is lost when a focused button goes away.
    const key = (e: KeyboardEvent) => {
      if (topDialog() !== el || e.defaultPrevented) return;
      if (e.key === "Escape") {
        e.preventDefault();
        c.current();
      }
      if (e.key !== "Tab") return;
      const all = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!all.length) return;
      const [first, last] = [all[0], all[all.length - 1]];
      if (!el.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    dialogs.push(el);
    document.addEventListener("keydown", key);
    return () => {
      dialogs.splice(dialogs.indexOf(el), 1);
      document.removeEventListener("keydown", key);
      // A dialog that finishes closing late must not take the focus from a newer one.
      const top = topDialog();
      if (before?.isConnected && (!top || top.contains(before))) before.focus({ preventScroll: true });
    };
  }, [ref]);
}

/** A scrolling screen with its title. */
export function Page({ title, sub, actions, wide, children }: { title: string; sub?: ReactNode; actions?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className="page" tabIndex={-1}>
      <div className={`inner ${wide ? "wide" : ""}`}>
        <header className="head">
          <div>
            <h1 className="title">{title}</h1>
            {sub && <p>{sub}</p>}
          </div>
          {actions}
        </header>
        {children}
      </div>
    </div>
  );
}

export function Moves({ onUp, onDown, first, last, name }: { onUp: () => void; onDown: () => void; first: boolean; last: boolean; name: string }) {
  return (
    <>
      <button type="button" className="sr" disabled={first} onClick={onUp}>{t("Move “{name}” up", { name })}</button>
      <button type="button" className="sr" disabled={last} onClick={onDown}>{t("Move “{name}” down", { name })}</button>
    </>
  );
}

/** Moving a highlight lets go of the last clicked button, so that Enter goes to the highlight. */
export const letGo = () => (document.activeElement as HTMLElement | null)?.blur();

/** Single keys that work anywhere on a screen, such as w and d for the two answers only a person can give. */
export function useKeys(keys: Record<string, () => void>) {
  const k = useRef(keys);
  k.current = keys;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
      // Letters belong to the field you are typing in. Esc always means "out of here".
      if (e.key !== "Escape" && (e.target as HTMLElement).closest("input:not([type=range],[type=checkbox]),textarea")) return;
      // A focused button, link or list keeps its own Enter.
      if (e.key === "Enter" && (e.target as HTMLElement).closest("button,a[href],select,summary,[role=button]")) return;
      const f = k.current[e.key];
      if (f) (e.preventDefault(), f());
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
}

/** A thin red line with a stroke through it. */
export const Crossed = ({ size = 32 }: { size?: number }) => (
  <svg className="crossed" width={size} height={size} viewBox="0 0 32 32" fill="none" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <motion.path d="M2 16h28" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, ease: [0.3, 0, 0.1, 1] }} />
    <motion.path className="over" d="M11 26L21 6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.2, delay: 0.32 }} />
  </svg>
);

/** You tested it, and then something changed: a green dot, a line, an amber one. */
export const Later = () => (
  <svg className="later" width="48" height="16" viewBox="0 0 48 16" fill="none" aria-hidden>
    <path d="M12 8h24" stroke="var(--line-2)" strokeWidth="2" />
    <circle cx="8" cy="8" r="5" fill="var(--ok)" />
    <circle cx="40" cy="8" r="5" fill="var(--bg)" stroke="var(--stale)" strokeWidth="2" />
  </svg>
);
