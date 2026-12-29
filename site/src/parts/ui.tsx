import { type HTMLMotionProps, motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import icon from "../../../ui/public/icon.svg?raw";
import { spring } from "../../../ui/src/lib/motion";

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
export function Logo({ size, rise }: { size: number; rise?: boolean }) {
  return (
    <svg className="logo" data-rise={rise || undefined} width={size} height={size} viewBox="60 60 904 904" aria-hidden>
      <path className="tile" d={TILE} />
      <path d="M260 648V504a144 144 0 0 1 144-144v288a144 144 0 0 1-144 144z" />
      <rect x="440" y="296" width="144" height="432" rx="72" />
      <path d="M764 376v144a144 144 0 0 1-144 144V376a144 144 0 0 1 144-144z" />
    </svg>
  );
}
