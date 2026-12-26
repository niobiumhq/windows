import type { Transition } from "motion/react";

/**
 * Springs, not curves. A spring can be interrupted and turned around at any
 * moment without a jump, which is most of what makes motion feel physical.
 * `visualDuration` is the time until something looks settled.
 */
export const spring = {
  /** Under the finger. */
  press: { type: "spring", visualDuration: 0.12, bounce: 0 },
  /** Small parts: a thumb, a tick, a fold. */
  quick: { type: "spring", visualDuration: 0.22, bounce: 0 },
  /** Things that change place. */
  move: { type: "spring", visualDuration: 0.34, bounce: 0.14 },
  /** A page growing out of what was clicked, and going back into it. */
  open: { type: "spring", visualDuration: 0.36, bounce: 0.06 },
  close: { type: "spring", visualDuration: 0.3, bounce: 0 },
  pop: { type: "spring", visualDuration: 0.28, bounce: 0.36 },
} satisfies Record<string, Transition>;

/** Content that settles after the surface that carries it. */
export const arrive = (i = 0) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { ...spring.move, delay: 0.06 + Math.min(i, 7) * 0.035 },
});
