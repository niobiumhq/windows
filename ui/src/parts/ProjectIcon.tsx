import { useEffect, useState } from "react";
import { call } from "../lib/api";

const CHANGED = "niobium:icon";

/** Asks for a picture and keeps it, or drops the chosen one. */
export async function chooseIcon(root: string, file: string) {
  await call("set_icon", { path: root, file });
  window.dispatchEvent(new Event(CHANGED));
}

/** The project's own icon, or its first letter when it has none. */
export function ProjectIcon({ root, name }: { root: string; name: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [changed, setChanged] = useState(0);
  useEffect(() => {
    const again = () => setChanged((n) => n + 1);
    window.addEventListener(CHANGED, again);
    return () => window.removeEventListener(CHANGED, again);
  }, []);
  useEffect(() => {
    let current = true;
    setUrl(null);
    call<string | null>("project_icon", { path: root }).then((u) => current && setUrl(u), () => {});
    return () => {
      current = false;
    };
  }, [root, changed]);
  return url ? <img className="project-icon" src={url} alt="" onError={() => setUrl(null)} /> : <span className="project-icon" aria-hidden>{[...name.trim()][0]?.toLocaleUpperCase()}</span>;
}
