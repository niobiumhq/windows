import { type HTMLMotionProps, motion } from "motion/react";
import { type LucideIcon, Minus, Square, X } from "lucide-react";
import type { ReactNode } from "react";
import icon from "../../../ui/public/icon.svg?raw";
import { spring } from "../../../ui/src/lib/motion";
import { MARKS, type Mark as Name } from "../marks";

type Props = Omit<HTMLMotionProps<"button">, "children"> & { tone?: "accent" | "ok" | "quiet" | ""; big?: boolean; icon?: LucideIcon; children?: ReactNode };

/** The app's button. */
export function Button({ tone = "", big, icon: Icon, children, className = "", ...p }: Props) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.97 }} transition={spring.press} className={`btn ${tone} ${big ? "big" : ""} ${className}`} {...p}>
      {Icon && <Icon size={16} strokeWidth={1.75} aria-hidden />}
      {children}
    </motion.button>
  );
}

const TILE = icon.match(/ d="([^"]+)"/)![1];

/** Three rising steps. `rise` lets them climb into place once. */
export function Logo({ size, rise }: { size: number | string; rise?: boolean }) {
  return (
    <svg className="logo" data-rise={rise || undefined} width={size} height={size} viewBox="60 60 904 904" aria-hidden>
      <path className="tile" d={TILE} />
      <path d="M260 648V504a144 144 0 0 1 144-144v288a144 144 0 0 1-144 144z" />
      <rect x="440" y="296" width="144" height="432" rx="72" />
      <path d="M764 376v144a144 144 0 0 1-144 144V376a144 144 0 0 1 144-144z" />
    </svg>
  );
}

/** The sign of an agent, in the colour of the text around it. */
export const Mark = ({ name, size = 16 }: { name: Name; size?: number | string }) => (
  <svg className="mark" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden>
    {MARKS[name].map((d) => <path key={d} d={d} clipRule="evenodd" />)}
  </svg>
);

/** Four panes: the sign people look for when they want the Windows version. */
export const Windows = ({ size = 16 }: { size?: number | string }) => (
  <svg className="mark" width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden>
    <path d="M1 1h6.6v6.6H1zM8.4 1H15v6.6H8.4zM1 8.4h6.6V15H1zM8.4 8.4H15V15H8.4z" />
  </svg>
);

/** The top of a window, the way Windows 11 draws it. Only a picture: the buttons do nothing. */
export const Caption = ({ children }: { children: ReactNode }) => (
  <div className="caption" aria-hidden>
    <span>{children}</span>
    <i><Minus size={14} strokeWidth={1.25} /></i>
    <i><Square size={11} strokeWidth={1.5} /></i>
    <i><X size={15} strokeWidth={1.25} /></i>
  </div>
);
