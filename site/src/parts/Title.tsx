import { AnimatePresence, motion, useReducedMotionConfig } from "motion/react";
import { useEffect, useState } from "react";
import { spring } from "../../../ui/src/lib/motion";
import { AGENTS } from "../marks";
import type { Text } from "../text/type";
import { Logo, Mark } from "./ui";

/** The agent in the first line keeps changing. The project in the second one stays. */
export function Title({ t }: { t: Text["hero"]["title"] }) {
  return (
    <h1 className="display giant">
      {t.map((line) => {
        // The sign belongs to the word before it, so a line never breaks between them.
        const [, start, word, sign, rest] = line.match(/^(.*?)(\S+) \{(\w+)\}(.*)$/)!;
        return (
          <span key={line}>
            {start}
            <i className="held">{word}&nbsp;{sign === "agent" ? <Turning /> : <i className="tile-in"><Logo size="1em" /></i>}</i>
            {rest}
          </span>
        );
      })}
    </h1>
  );
}

/** Goes through every agent once and rests on the first one again. */
function Turning() {
  const [i, setI] = useState(0);
  const calm = useReducedMotionConfig();
  useEffect(() => {
    if (calm || i >= AGENTS.length) return;
    const next = setTimeout(() => setI(i + 1), i ? 1100 : 1800);
    return () => clearTimeout(next);
  }, [i, calm]);
  const [name] = AGENTS[i % AGENTS.length];
  return (
    <i className="tile-in turning">
      <AnimatePresence initial={false}>
        <motion.i key={i} className="metal" data-metal={name} initial={{ y: "100%" }} animate={{ y: "0%" }} exit={{ y: "-100%" }} transition={spring.glide}><Mark name={name} size="0.56em" /></motion.i>
      </AnimatePresence>
    </i>
  );
}
