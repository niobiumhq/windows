import { motion } from "motion/react";
import { Film } from "lucide-react";
import { useEffect, useState } from "react";
import { asError, call } from "../lib/api";
import { spring } from "../lib/motion";
import { set } from "../lib/store";
import type { ApiError, Snapshot } from "../lib/types";
import { lang, msg, t, tn } from "../lib/i18n";
import { Stopped } from "../parts/Film";
import { Button, CopyButton, Page, Reading, Switch } from "../parts/ui";

export function Share({ snap }: { snap: Snapshot }) {
  return (
    <Page title={t("Summary for another AI")} sub={t("Everything another AI needs to know about your project. Paste it into any chat.")} actions={<Button icon={Film} onClick={() => set({ travel: { film: true } })}>{t("Build film")}</Button>}>
      <Passport snap={snap} />
    </Page>
  );
}

const PARTS = [
  ["done", msg("What works")],
  ["decisions", msg("Decisions")],
  ["rules", msg("Red lines")],
  ["attempts", msg("Failed ideas")],
  ["next", msg("Next step")],
] as const;

function Passport({ snap }: { snap: Snapshot }) {
  const [parts, setParts] = useState({ done: true, decisions: true, rules: true, attempts: true, next: true });
  const [text, setText] = useState("");
  const [stop, setStop] = useState<ApiError | null>(null);
  const code = lang();
  useEffect(() => {
    call<string>("passport", { path: snap.root, parts, lang: code }).then((t) => (setText(t), setStop(null)), (e) => setStop(asError(e)));
  }, [snap, parts, code]);
  if (stop) return <Stopped e={stop} />;
  if (!text) return <Reading>{t("Writing the summary")}</Reading>;
  const lines = text.split("\n");
  return (
    <div className="passport">
      <motion.section className="sheet" layout="size" transition={spring.move}>
        <pre tabIndex={0} aria-label={t("Summary text")}>{lines.map((l, i) => {
          const m = l.match(/^(\p{Lu}[^:]{2,40}:)(.*)$/u);
          return <span key={i}>{m ? <><b>{m[1]}</b>{m[2]}</> : l}{"\n"}</span>;
        })}</pre>
      </motion.section>
      <aside>
        <CopyButton size="big" label={t("Copy the summary")} text={text} />
        <p className="hint">{tn(text.split(/\s+/).filter(Boolean).length, "{n} word, checked for passwords and keys.", "{n} words, checked for passwords and keys.")}</p>
        <h2 className="sub">{t("What goes in")}</h2>
        <div className="group">{PARTS.map(([k, label]) => <div key={k} className="item"><span className="grow">{t(label)}</span><Switch label={t(label)} on={parts[k]} onChange={(v) => setParts({ ...parts, [k]: v })} /></div>)}</div>
      </aside>
    </div>
  );
}

