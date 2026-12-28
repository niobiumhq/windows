import { useEffect, useState } from "react";
import { call } from "../lib/api";

/** The project's own icon, or its first letter when it has none. */
export function ProjectIcon({ root, name }: { root: string; name: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    setUrl(null);
    call<string | null>("project_icon", { path: root }).then((u) => current && setUrl(u), () => {});
    return () => {
      current = false;
    };
  }, [root]);
  return url ? <img className="mine" src={url} alt="" onError={() => setUrl(null)} /> : <span className="mine" aria-hidden>{[...name.trim()][0]?.toLocaleUpperCase()}</span>;
}
