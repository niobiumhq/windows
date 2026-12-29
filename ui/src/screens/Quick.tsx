import { useEffect, useRef, useState } from "react";
import { asError, call } from "../lib/api";
import type { Boot, Receipt } from "../lib/types";
import { PastedPreview, usePasteImage } from "../parts/Answer";
import { Button } from "../parts/ui";
import { useAppearance } from "./Settings";
import { DEFAULTS, set, useStore } from "../lib/store";
import { fromCore, resolve, setLang, t } from "../lib/i18n";

/** The small window behind the global shortcut. */
export function Quick() {
  useAppearance();
  setLang(useStore((s) => resolve(s.settings.language)));
  const [projects, setProjects] = useState<{ root: string; name: string }[]>([]);
  const [project, setProject] = useState<{ root: string; name: string } | null>(null);
  const [text, setText] = useState("");
  const [say, setSay] = useState("");
  const paste = usePasteImage();
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const load = () =>
      call<Boot>("boot").then((b) => {
        set({ settings: { ...DEFAULTS, ...b.settings } });
        const alive = b.projects.filter((p) => p.exists);
        setProjects(alive);
        setProject((cur) => (cur && alive.some((p) => p.root === cur.root) ? cur : (alive[0] ?? null)));
        input.current?.focus();
      });
    void load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);
  const hide = () => void call("hide_quick").catch(() => {});
  const send = async () => {
    const body = text.trim() || (paste.image ? t("Screenshot attached") : "");
    if (!body || !project) return;
    try {
      const r = await call<Receipt>("add_note", { path: project.root, text: body });
      let lost = "";
      if (paste.image && r?.id) {
        await call("attach_proof", { path: project.root, id: r.id, name: paste.image.name, data: paste.image.base64 }).catch((x) => (lost = fromCore(asError(x).message)));
      }
      setText("");
      paste.clear();
      setSay(lost ? t("Your words are saved, the screenshot is not: {why}", { why: lost }) : t("Saved for the next agent"));
      if (!lost) setTimeout(() => (setSay(""), hide()), 700);
    } catch (e) {
      setSay(fromCore(asError(e).message));
    }
  };
  return (
    <main className="quick" onPaste={paste.onPaste} onKeyDown={(e) => e.key === "Escape" && hide()}>
      <div className="quick-head">
        <h1>{project ? t("To the next agent in {name}", { name: project.name }) : t("Open a project in Niobium first")}</h1>
        {projects.length > 1 && project && (
          <select className="field tool-pick" aria-label={t("Project")} value={project.root} onChange={(e) => setProject(projects.find((p) => p.root === e.target.value) ?? project)}>
            {projects.map((p) => <option key={p.root} value={p.root}>{p.name}</option>)}
          </select>
        )}
      </div>
      <PastedPreview image={paste.image} clear={paste.clear} />
      <textarea ref={input} autoFocus aria-label={t("Your thought")} placeholder={t("What did you notice? (Ctrl+V pastes a screenshot)")} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), void send())} />
      <footer><span role="status">{say || t("Enter sends it, Esc closes")}</span><Button tone="accent" disabled={(!text.trim() && !paste.image) || !project} onClick={() => void send()}>{t("Send")}</Button></footer>
    </main>
  );
}
