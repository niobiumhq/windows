import { motion, useReducedMotionConfig } from "motion/react";
import { type HTMLAttributes, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { spring } from "../lib/motion";

/**
 * React Bits-style spotlight surface: tracks the pointer with a soft, calm
 * specular glow that respects Niobium's paper-and-ink restraint.
 */
export function SpotlightCard({
  className = "",
  children,
  onPointerMove,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  const calm = useReducedMotionConfig();
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(e);
    if (calm || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(1)}px`);
    ref.current.style.setProperty("--my", `${(e.clientY - r.top).toFixed(1)}px`);
  };
  return (
    <div ref={ref} className={`spot ${className}`} onPointerMove={move} {...rest}>
      {children}
    </div>
  );
}

/**
 * React Bits-style soft blur-to-sharp headline reveal.
 */
export function BlurText({ text, className = "", as = "h1" }: { text: string; className?: string; as?: "h1" | "h2" | "span" }) {
  const calm = useReducedMotionConfig();
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={calm ? { opacity: 1 } : { opacity: 0, y: 8, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={spring.move}
    >
      {text}
    </Tag>
  );
}

/**
 * Smoothly counts to the latest integer value without layout shift.
 */
export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const calm = useReducedMotionConfig();
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    if (calm || prev.current === value) {
      prev.current = value;
      setShown(value);
      return;
    }
    const from = prev.current;
    const diff = value - from;
    const dur = 240;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const eased = 1 - (1 - k) ** 3;
      setShown(Math.round(from + diff * eased));
      if (k < 1) raf = requestAnimationFrame(tick);
      else prev.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, calm]);
  return <span className={`countup ${className}`}>{shown}</span>;
}
