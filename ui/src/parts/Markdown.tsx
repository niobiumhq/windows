import { type ReactNode, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { call } from "../lib/api";
import { lookUp } from "../lib/glossary";
import { spring } from "../lib/motion";
import { complain } from "../lib/store";

/**
 * A small Markdown reader that only ever creates React elements. Project files
 * are untrusted: no HTML, no scripts, no remote images.
 */
export function Markdown({ text, explain = false }: { text: string; explain?: boolean }) {
  return <div className="md">{blocks(text, explain)}</div>;
}

export function Inline({ text, explain = false }: { text: string; explain?: boolean }) {
  return <>{inline(text, explain)}</>;
}

function blocks(text: string, explain: boolean): ReactNode[] {
  const lines = text.replace(/\r/g, "").replace(/<!--[\s\S]*?-->/g, "").split("\n");
  const out: ReactNode[] = [];
  let i = 0;
  const list = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  while (i < lines.length) {
    const l = lines[i];
    const key = out.length;
    if (!l.trim()) {
      i++;
    } else if (/^\s*(```|~~~)/.test(l)) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^\s*(```|~~~)/.test(lines[i])) body.push(lines[i++]);
      i++;
      out.push(<pre key={key}><code>{body.join("\n")}</code></pre>);
    } else if (/^#{1,6}\s/.test(l)) {
      out.push(<h3 key={key} className="h3">{inline(l.replace(/^#+\s*/, ""), explain)}</h3>);
      i++;
    } else if (/^\s*>/.test(l)) {
      const body: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ""));
      out.push(<blockquote key={key}>{blocks(body.join("\n"), explain)}</blockquote>);
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) {
      i++;
    } else if (l.includes("|") && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1] ?? "")) {
      const row = (r: string) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const head = row(l);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|")) rows.push(row(lines[i++]));
      out.push(
        <table key={key}>
          <thead><tr>{head.map((c, j) => <th key={j}>{inline(c, explain)}</th>)}</tr></thead>
          <tbody>{rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{inline(c, explain)}</td>)}</tr>)}</tbody>
        </table>,
      );
    } else if (list.test(l)) {
      const ordered = /\d/.test(l.match(list)![2]);
      const items: string[] = [];
      while (i < lines.length && lines[i].trim()) {
        const m = lines[i].match(list);
        if (m && m[1].length < 2) items.push(m[3]);
        else if (items.length) items[items.length - 1] += "\n" + lines[i].trim();
        i++;
      }
      const li = items.map((t, k) => <li key={k}>{inline(t.replace(/\n(?:[-*+]\s)?/g, " "), explain)}</li>);
      out.push(ordered ? <ol key={key}>{li}</ol> : <ul key={key}>{li}</ul>);
    } else {
      const body = [l];
      i++;
      while (i < lines.length && lines[i].trim() && !/^\s*(```|~~~|#{1,6}\s|>|[-*+]\s|\d+[.)]\s)/.test(lines[i])) body.push(lines[i++]);
      out.push(<p key={key}>{inline(body.join(" ").replace(/\\(#)/g, "$1"), explain)}</p>);
    }
  }
  return out;
}

const TOKEN = /(`[^`]+`)|(\*\*[^*]+\*\*|__[^_]+__)|(!?\[[^\]]*\]\([^)\s]+(?:\s+"[^"]*")?\))|(\*[^*\s][^*]*\*)|(https?:\/\/[^\s<>)"']+[^\s<>)"'.,;:!?])/;

function inline(text: string, explain: boolean): ReactNode[] {
  const out: ReactNode[] = [];
  let rest = text;
  let k = 0;
  while (rest) {
    const m = rest.match(TOKEN);
    if (!m || m.index === undefined) {
      out.push(...words(rest, explain, k));
      break;
    }
    if (m.index) out.push(...words(rest.slice(0, m.index), explain, k++));
    const t = m[0];
    if (m[1]) out.push(<code key={`c${k++}`}>{t.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={`b${k++}`}>{inline(t.slice(2, -2), explain)}</strong>);
    else if (m[3]) {
      const [, img, label, url] = t.match(/^(!?)\[([^\]]*)\]\(([^)\s]+)/)!;
      out.push(img ? <span key={`i${k++}`} className="faint">{label || "picture"}</span> : <Link key={`l${k++}`} url={url}>{label}</Link>);
    } else if (m[4]) out.push(<em key={`e${k++}`}>{inline(t.slice(1, -1), explain)}</em>);
    else out.push(<Link key={`u${k++}`} url={t}>{t}</Link>);
    rest = rest.slice(m.index + t.length);
  }
  return out;
}

/** Shows the real address on hover, so a label can't pretend to be another site. */
function Link({ url, children }: { url: string; children: ReactNode }) {
  if (!/^https?:\/\//i.test(url)) return <span title={url}>{children}</span>;
  return (
    <button type="button" className="link" title={url} onClick={() => void call("open_url", { url }).catch(complain)}>
      {children}
    </button>
  );
}

function words(text: string, explain: boolean, base: number): ReactNode[] {
  if (!explain) return [text];
  return text.split(/([A-Za-z]{3,})/).map((w, i) => {
    const meaning = i % 2 ? lookUp(w) : undefined;
    return meaning ? <Term key={`${base}-${i}`} word={w} meaning={meaning} /> : w;
  });
}

function Term({ word, meaning }: { word: string; meaning: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const id = useId();
  return (
    <span style={{ position: "relative" }}>
      <button
        ref={ref}
        type="button"
        className="term-word"
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      >
        {word}
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            id={id}
            role="tooltip"
            className="pop"
            style={{ left: -12, top: "calc(100% + 8px)", width: 270, padding: "11px 14px", fontSize: 14, lineHeight: 1.45, transformOrigin: "30px 0" }}
            initial={{ opacity: 0, scale: 0.92, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={spring.quick}
          >
            {meaning}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
