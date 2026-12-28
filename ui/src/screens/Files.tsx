import { motion } from "motion/react";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { call } from "../lib/api";
import { arrive, spring } from "../lib/motion";
import { complain, entry, open, useStore } from "../lib/store";
import { part, plural } from "../lib/text";
import type { Entry, FileStory, Snapshot } from "../lib/types";
import { Inline } from "../parts/Markdown";
import { Empty, Mark, Page, Status } from "../parts/ui";

let last = "";

/** "Why is it like this?" */
export function Files({ snap }: { snap: Snapshot }) {
  const [files, setFiles] = useState<[string, number][] | null>(null);
  const [q, setQ] = useState("");
  const [file, setFile] = useState(last);
  const [story, setStory] = useState<FileStory | null>(null);
  const revision = useStore((s) => s.snap?.revision);

  useEffect(() => {
    call<[string, number][]>("files", { path: snap.root }).then((f) => {
      setFiles(f);
      // Start with the file that has the most to tell.
      setFile((x) => (x && f.some((y) => y[0] === x) ? x : ([...f].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "")));
    }, complain);
  }, [snap.root, revision]);
  useEffect(() => {
    if (!file) return;
    last = file;
    let live = true;
    call<FileStory>("file_story", { path: snap.root, file }).then((s) => live && setStory(s), complain);
    return () => {
      live = false;
    };
  }, [file, snap.root, revision]);

  const shown = useMemo(() => {
    const w = q.toLowerCase().trim();
    const f = (files ?? []).filter(([p]) => p.toLowerCase().includes(w));
    return (w ? f : [...f].sort((a, b) => Number(b[1] > 0) - Number(a[1] > 0))).slice(0, 300);
  }, [files, q]);

  if (files && !files.length) return <Page title="Files"><Empty title="No files to explain yet">This works once the project has a saved history. You can start one in Settings.</Empty></Page>;

  const pick = (ids: string[]) => ids.map((i) => entry(snap, i)).filter((x): x is Entry => !!x);
  const slash = file.lastIndexOf("/") + 1;
  return (
    <div className="split">
      <div className="browse">
        <label><Search size={16} aria-hidden /><input placeholder="Find a file" aria-label="Find a file" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <nav aria-label="Files">
          {shown.map(([f, n]) => {
            const cut = f.lastIndexOf("/") + 1;
            return (
              <button key={f} type="button" aria-current={f === file} title={f} onClick={() => setFile(f)}>
                {f === file && <motion.i className="thumb" layoutId="file" transition={spring.quick} style={{ borderRadius: 10 }} />}
                <span className="clip grow">{f.slice(cut)}{cut > 0 && <small>{f.slice(0, cut - 1)}</small>}</span>
                {n > 0 && <small aria-label={plural(n, "note")}>{n}</small>}
              </button>
            );
          })}
          {files && !shown.length && <p className="soft">No file has “{q}” in its name.</p>}
        </nav>
      </div>
      <div className="page">
        <div className="inner story">
          <h1 className="sub">Why is it like this?</h1>
          {story && story.file === file && (
            <div key={file}>
              <motion.div {...arrive(0)}>
                <h2 className="title">{file.slice(slash)}</h2>
                <p className="soft">
                  {slash > 0 && <span className="mono">{file.slice(0, slash)} </span>}
                  {story.changes.length + story.decisions.length === 0 ? "No agent has explained this file yet." : `Shaped by ${[story.decisions.length && plural(story.decisions.length, "decision"), story.changes.length && plural(story.changes.length, "change")].filter(Boolean).join(" and ")}.`}
                </p>
              </motion.div>
              {story.rules.map((r) => <motion.p key={r} {...arrive(1)} className="ruled"><b>Red line</b> <Inline text={r} /></motion.p>)}
              <Group title="Decisions behind it" list={pick(story.decisions)} text={(e) => part.chosen(e) || part.why(e)} i={1} />
              <Group title="What changed it" list={pick(story.changes)} text={(e) => part.why(e) || part.what(e)} i={3} />
              <Group title="Tried and dropped" list={pick(story.attempts)} text={part.failed} i={5} />
              {(story.unknown > 0 || story.first) && (
                <motion.p {...arrive(6)} className="hint">
                  {story.first && `First appeared in “${story.first.title}”, ${new Date(story.first.time * 1000).toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric" })}.`}
                  {story.unknown > 0 && ` ${plural(story.unknown, "older change")} without notes.`}
                </motion.p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Group({ title, list, text, i }: { title: string; list: Entry[]; text: (e: Entry) => string; i: number }) {
  if (!list.length) return null;
  return (
    <motion.section className="part" {...arrive(i)}>
      <h2>{title}</h2>
      {list.map((e) => (
        <button key={e.id} type="button" className={`line ${e.status === "undone" ? "undone" : ""}`} data-from={`file-${e.id}`} onClick={() => open(e.id, "file")}>
          <span className="sign"><Mark e={e} /></span>
          <span className="grow">
            <b>{e.title}{e.fields.choice && <em> {e.fields.choice}</em>}</b>
            {text(e) && <span className="soft"><Inline text={text(e)} /></span>}
            {e.status !== "works" && e.kind === "change" && <small><Status entry={e} /></small>}
          </span>
        </button>
      ))}
    </motion.section>
  );
}
