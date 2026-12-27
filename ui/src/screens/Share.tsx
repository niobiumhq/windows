import { motion } from "motion/react";
import { Film } from "lucide-react";
import { useEffect, useState } from "react";
import { asError, call } from "../lib/api";
import { spring } from "../lib/motion";
import { set } from "../lib/store";
import type { ApiError, Snapshot } from "../lib/types";
import { Stopped } from "../parts/Film";
import { Button, CopyButton, Page, Reading, Switch } from "../parts/ui";

export function Share({ snap }: { snap: Snapshot }) {
  return (
    <Page title="Summary for another AI" sub="Everything another AI needs to know about your project. Paste it into any chat." actions={<Button icon={Film} onClick={() => set({ travel: { film: true } })}>Build film</Button>}>
      <Passport snap={snap} />
    </Page>
  );
}

const PARTS = [
  ["done", "What works"],
  ["decisions", "Decisions"],
  ["rules", "Red lines"],
  ["attempts", "Failed ideas"],
  ["next", "Next step"],
] as const;

function Passport({ snap }: { snap: Snapshot }) {
  const [parts, setParts] = useState({ done: true, decisions: true, rules: true, attempts: true, next: true });
  const [text, setText] = useState("");
  const [stop, setStop] = useState<ApiError | null>(null);
  useEffect(() => {
    call<string>("passport", { path: snap.root, parts }).then((t) => (setText(t), setStop(null)), (e) => setStop(asError(e)));
  }, [snap, parts]);
  if (stop) return <Stopped e={stop} />;
  if (!text) return <Reading>Writing the summary</Reading>;
  const lines = text.split("\n");
  return (
    <div className="passport">
      <motion.section className="sheet" layout="size" transition={spring.move}>
        <pre tabIndex={0} aria-label="Summary text">{lines.map((l, i) => {
          const m = l.match(/^([A-Z][^:]{2,40}:)(.*)$/);
          return <span key={i}>{m ? <><b>{m[1]}</b>{m[2]}</> : l}{"\n"}</span>;
        })}</pre>
      </motion.section>
      <aside>
        <CopyButton size="big" label="Copy the summary" text={text} />
        <p className="hint">{text.split(/\s+/).filter(Boolean).length} words, checked for passwords and keys.</p>
        <h2 className="sub">What goes in</h2>
        <div className="group">{PARTS.map(([k, label]) => <div key={k} className="item"><span className="grow">{label}</span><Switch label={label} on={parts[k]} onChange={(v) => setParts({ ...parts, [k]: v })} /></div>)}</div>
      </aside>
    </div>
  );
}

