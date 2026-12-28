import type { Transition } from "motion/react";

/** One family of springs. Small things answer at once, large things settle softly. */
export const spring = {
  /** Under the finger. */
  press: { type: "spring", visualDuration: 0.1, bounce: 0 },
  /** Small parts: a thumb, a fold. */
  quick: { type: "spring", visualDuration: 0.2, bounce: 0 },
  /** Things that change place. */
  move: { type: "spring", visualDuration: 0.28, bounce: 0.1 },
  /** A page growing out of what was clicked, and going back into it. */
  open: { type: "spring", visualDuration: 0.28, bounce: 0.04 },
  close: { type: "spring", visualDuration: 0.22, bounce: 0 },
  /** Ticks and counts. */
  pop: { type: "spring", visualDuration: 0.26, bounce: 0.32 },
  /** Days gliding past each other. */
  glide: { type: "spring", visualDuration: 0.42, bounce: 0.08 },
} satisfies Record<string, Transition>;

/** The radii of tokens.css, for elements that Motion stretches and must correct itself. */
export const radius = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20 } as const;

/** Content that settles just after its container. */
export const arrive = (i = 0) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { ...spring.move, delay: Math.min(i, 6) * 0.024 },
});
