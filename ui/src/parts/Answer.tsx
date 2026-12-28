import { motion } from "motion/react";
import { Check, Minus, Plus, X } from "lucide-react";
import { type ClipboardEvent, useEffect, useState } from "react";
import { call, fileToBase64 } from "../lib/api";
import { spring } from "../lib/motion";
import { act, complain, get, refresh } from "../lib/store";
import type { Option } from "../lib/text";
import type { Entry } from "../lib/types";
import { Inline } from "./Markdown";
import { msg, t } from "../lib/i18n";
import { Button, IconButton } from "./ui";

export type PastedImage = { preview: string; base64: string; name: string };

/** Captures pasted screenshots (Ctrl+V) with a preview and one-click remove. */
export function usePasteImage() {
  const [image, setImage] = useState<PastedImage | null>(null);
  const onPaste = (e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (!item.type.startsWith("image/")) continue;
      const file = item.getAsFile();
      if (!file) continue;
      e.preventDefault();
      const ext = item.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
      void fileToBase64(file).then((base64) => base64 && setImage({ preview: `data:${item.type};base64,${base64}`, base64, name: `screenshot.${ext}` }), complain);
      break;
    }
  };
  return { image, clear: () => setImage(null), onPaste };
}

export function PastedPreview({ image, clear }: { image: PastedImage | null; clear: () => void }) {
  if (!image) return null;
  return (
    <div className="pasted">
      <img src={image.preview} alt={t("Pasted screenshot preview")} />
      <IconButton label={t("Remove screenshot")} title={t("Remove screenshot")} icon={X} onClick={clear} />
    </div>
  );
}

/** The agent's test steps. Ticking them off is saved locally so progress survives switching screens. */
export function Steps({ list, id }: { list: string[]; id?: string }) {
  const key = id ? `niobium:steps:${id}` : "";
  const [done, setDone] = useState<number[]>(() => {
    if (!key) return [];
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
      return Array.isArray(saved) ? saved.filter((n): n is number => typeof n === "number") : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    if (!key) return;
    try {
      if (done.length) localStorage.setItem(key, JSON.stringify(done));
      else localStorage.removeItem(key);
    } catch {}
  }, [key, done]);
  if (!list.length) return <p className="soft">{t("The agent left no steps. Try it your own way, or send it back and ask for steps.")}</p>;
  return (
    <ol className="steps">
      {list.map((s, i) => {
        const on = done.includes(i);
        return (
          <li key={i}>
            <button type="button" role="checkbox" aria-checked={on} onClick={() => setDone(on ? done.filter((x) => x !== i) : [...done, i])}>
              <span className="n">{on ? <motion.span initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={spring.pop}><Check size={12} strokeWidth={3} aria-hidden /></motion.span> : i + 1}</span>
              <span className="md"><Inline text={s} /></span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function clearSteps(id: string) {
  try {
    localStorage.removeItem(`niobium:steps:${id}`);
  } catch {}
}

const COMMON = [msg("Nothing happens"), msg("It looks wrong"), msg("I see an error"), msg("Something else broke")];

/** "Doesn't work" is only useful to the next agent with a reason. */
export function WentWrong({ e, back, sent }: { e: Entry; back: () => void; sent: (info: { reason: string; instead: string; attemptId?: string }) => void }) {
  const [reason, setReason] = useState("");
  const [instead, setInstead] = useState("");
  const [busy, setBusy] = useState(false);
  const paste = usePasteImage();
  const common = COMMON.map((c) => t(c));
  const bare = (s: string) => common.reduce((r, x) => (r.startsWith(x) ? r.slice(x.length).replace(/^\. ?/, "") : r), s);
  const send = async () => {
    if (busy) return;
    setBusy(true);
    const r = await act("verdict", { id: e.id, works: false, reason, instead }, t("Sent back. It's first in the plan again."));
    if (r) clearSteps(e.id);
    if (r && paste.image) {
      const path = get().snap?.root;
      if (path) {
        await call("attach_proof", { path, id: r.id || e.id, name: paste.image.name, data: paste.image.base64 }).catch(complain);
        await refresh();
      }
      paste.clear();
    }
    setBusy(false);
    if (r) sent({ reason: reason.trim(), instead: instead.trim(), attemptId: r.id });
  };
  return (
    <div className="wrong" onPaste={paste.onPaste}>
      <h3>{t("What went wrong?")}</h3>
      <p className="soft">{t("The next agent reads this, so it won't try the same thing again. Press Ctrl+V to paste a screenshot.")}</p>
      <div className="picks">
        {common.map((q) => {
          const on = reason.startsWith(q);
          return <button key={q} type="button" className="pick" aria-pressed={on} onClick={() => setReason(on ? bare(reason) : [q, bare(reason)].filter(Boolean).join(". ") + (bare(reason) ? "" : "."))}>{q}</button>;
        })}
      </div>
      <textarea className="field" autoFocus rows={3} aria-label={t("What went wrong?")} placeholder={t("I clicked Save and nothing happened (or Ctrl+V a screenshot)")} value={reason} onChange={(x) => setReason(x.target.value)} />
      <PastedPreview image={paste.image} clear={paste.clear} />
      <input className="field" aria-label={t("What should it try instead?")} placeholder={t("An idea for the next try (optional)")} value={instead} onChange={(x) => setInstead(x.target.value)} />
      <div className="acts">
        <Button size="big" onClick={back}>{t("Back")}</Button>
        <Button size="big" tone="bad" disabled={busy} onClick={() => void send()}>{t("Send it back")}</Button>
      </div>
    </div>
  );
}

/** What speaks for and against one option, in the agent's words. */
export function Sides({ o }: { o: Option }) {
  return (
    <span className="sides">
      {o.good.map((g) => <span key={g} className="good"><Plus size={16} strokeWidth={1.75} aria-label={t("Good:")} /><span><Inline text={g} /></span></span>)}
      {o.bad.map((g) => <span key={g} className="con"><Minus size={16} strokeWidth={1.75} aria-label={t("Bad:")} /><span><Inline text={g} /></span></span>)}
      {o.text && o.text !== o.name && <span><span /><span><Inline text={o.text} /></span></span>}
    </span>
  );
}
