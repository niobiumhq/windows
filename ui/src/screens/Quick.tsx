import { useEffect, useRef, useState } from "react";
import { asError, call } from "../lib/api";
import type { Boot } from "../lib/types";
import { Button } from "../parts/ui";
import { useAppearance } from "./Settings";
import { DEFAULTS, set } from "../lib/store";

/** The small window behind the global shortcut. */
export function Quick() {
  useAppearance();
  const [project, setProject] = useState<{ root: string; name: string } | null>(null);
  const [text, setText] = useState("");
  const [say, setSay] = useState("");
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
    if (!text.trim() || !project) return;
    try {
      await call("add_note", { path: project.root, text });
      setText("");
      setSay("Saved for the next agent");
      setTimeout(() => (setSay(""), hide()), 700);
    } catch (e) {
      setSay(asError(e).message);
    }
  };
  return (
    <main className="quick" onKeyDown={(e) => e.key === "Escape" && hide()}>
      <h1>{project ? `To the next agent in ${project.name}` : "Open a project in Niobium first"}</h1>
      <textarea ref={input} autoFocus aria-label="Your thought" placeholder="What did you notice?" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), void send())} />
      <footer><span role="status">{say || "Enter sends it, Esc closes"}</span><Button tone="accent" disabled={!text.trim() || !project} onClick={() => void send()}>Send</Button></footer>
    </main>
  );
}
