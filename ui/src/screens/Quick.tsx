import { useEffect, useRef, useState } from "react";
import { asError, call } from "../lib/api";
import type { Boot, Receipt } from "../lib/types";
import { PastedPreview, usePasteImage } from "../parts/Answer";
import { Button } from "../parts/ui";
import { useAppearance } from "./Settings";
import { DEFAULTS, set } from "../lib/store";

/** The small window behind the global shortcut. */
export function Quick() {
  useAppearance();
  const [project, setProject] = useState<{ root: string; name: string } | null>(null);
  const [text, setText] = useState("");
  const [say, setSay] = useState("");
  const paste = usePasteImage();
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const load = () =>
      call<Boot>("boot").then((b) => {
        set({ settings: { ...DEFAULTS, ...b.settings } });
        setProject(b.projects.find((p) => p.exists) ?? null);
        input.current?.focus();
      });
    void load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);
  const hide = () => void call("hide_quick").catch(() => {});
  const send = async () => {
    const body = text.trim() || (paste.image ? "Screenshot attached" : "");
    if (!body || !project) return;
    try {
      const r = await call<Receipt>("add_note", { path: project.root, text: body });
      let lost = "";
      if (paste.image && r?.id) {
        await call("attach_proof", { path: project.root, id: r.id, name: paste.image.name, data: paste.image.base64 }).catch((x) => (lost = asError(x).message));
      }
      setText("");
      paste.clear();
      setSay(lost ? `Your words are saved, the screenshot is not: ${lost}` : "Saved for the next agent");
      if (!lost) setTimeout(() => (setSay(""), hide()), 700);
    } catch (e) {
      setSay(asError(e).message);
    }
  };
  return (
    <main className="quick" onPaste={paste.onPaste} onKeyDown={(e) => e.key === "Escape" && hide()}>
      <h1>{project ? `To the next agent in ${project.name}` : "Open a project in Niobium first"}</h1>
      <PastedPreview image={paste.image} clear={paste.clear} />
      <textarea ref={input} autoFocus aria-label="Your thought" placeholder="What did you notice? (Ctrl+V pastes a screenshot)" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), void send())} />
      <footer><span role="status">{say || "Enter sends it, Esc closes"}</span><Button tone="accent" disabled={(!text.trim() && !paste.image) || !project} onClick={() => void send()}>Send</Button></footer>
    </main>
  );
}
