import type { Transition } from "motion/react";

/**
 * One unified spring family across the whole app: crisp, responsive, and
 * interruptible without jittery bounce.
 */
export const spring = {
  /** Under the finger. */
  press: { type: "spring", visualDuration: 0.12, bounce: 0 },
  /** Small parts: a switch, a thumb, a fold. */
  quick: { type: "spring", visualDuration: 0.2, bounce: 0 },
  /** Things that change place. */
  move: { type: "spring", visualDuration: 0.25, bounce: 0.04 },
  /** A page growing out of what was clicked, and going back into it. */
  open: { type: "spring", visualDuration: 0.26, bounce: 0.02 },
  close: { type: "spring", visualDuration: 0.22, bounce: 0 },
  /** Badges and confirmation ticks. */
  pop: { type: "spring", visualDuration: 0.22, bounce: 0.14 },
} satisfies Record<string, Transition>;

/** Content that settles smoothly after its container. */
export const arrive = (i = 0) => ({
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { ...spring.move, delay: Math.min(i, 6) * 0.024 },
});
