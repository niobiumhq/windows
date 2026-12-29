import { motion } from "motion/react";
import { useState } from "react";
import { spring } from "../../../ui/src/lib/motion";
import { file } from "../links";
import type { Lang, Text } from "../text/type";

type Name = keyof Text["ask"]["items"];

/** The questions people have, answered with the app itself. */
export function Ask({ t, lang }: { t: Text["ask"]; lang: Lang }) {
  const [on, setOn] = useState<Name>("away");
  return (
    <section className="ask wrap">
      <header>
        <h2 className="display">{t.title}</h2>
        <p className="lead">{t.lead}</p>
      </header>
      <ul>
        {(Object.keys(t.items) as Name[]).map((k) => (
          <li key={k} data-on={on === k || undefined}>
            <button type="button" aria-expanded={on === k} aria-controls={`ask-${k}`} onClick={() => setOn(k)}>
              {on === k && <motion.i layoutId="asked" transition={spring.move} />}
              <span>{t.items[k].title}</span>
            </button>
            <div className="answer" id={`ask-${k}`}>
              <p>{t.items[k].text}</p>
              <picture>
                <source media="(prefers-color-scheme: light)" srcSet={file(`shots/${k}-${lang}-light.webp`)} />
                <img src={file(`shots/${k}-${lang}-dark.webp`)} alt="" width={900} height={600} loading="lazy" />
              </picture>
            </div>
          </li>
        ))}
      </ul>
      <p className="hint">{t.sample}</p>
    </section>
  );
}
