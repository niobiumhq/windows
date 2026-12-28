import { motion } from "motion/react";
import { ChevronRight, FileText, Folder, FolderOpen, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { call } from "../lib/api";
import { radius, spring } from "../lib/motion";
import { complain, entry, open, useStore } from "../lib/store";
import { part } from "../lib/text";
import { locale, t, tn } from "../lib/i18n";
import type { Entry, FileStory, Snapshot } from "../lib/types";
import { Inline } from "../parts/Markdown";
import { Empty, Mark, Page, Reading, Status } from "../parts/ui";

const lastByRoot = new Map<string, string>();

type TreeNode = {
  name: string;
  path: string;
  isDir: boolean;
  notes: number;
  children: TreeNode[];
};

function buildTree(list: [string, number][]): TreeNode[] {
  const root: TreeNode = { name: "", path: "", isDir: true, notes: 0, children: [] };
  const dirs = new Map<string, TreeNode>([["", root]]);
  for (const [full, notes] of list) {
    const parts = full.split("/");
    let cur = "";
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      const next = cur ? `${cur}/${name}` : name;
      const isDir = i < parts.length - 1;
      const parent = dirs.get(cur)!;
      if (isDir) {
        let node = dirs.get(next);
        if (!node) {
          node = { name, path: next, isDir: true, notes: 0, children: [] };
          dirs.set(next, node);
          parent.children.push(node);
        }
        node.notes += notes;
      } else {
        parent.children.push({ name, path: full, isDir: false, notes, children: [] });
      }
      cur = next;
    }
  }
  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => Number(b.isDir) - Number(a.isDir) || Number(b.notes > 0) - Number(a.notes > 0) || a.name.localeCompare(b.name));
    for (const n of nodes) if (n.isDir) sortNodes(n.children);
  };
  sortNodes(root.children);
  return root.children;
}

/** "Why is it like this?" */
export function Files({ snap }: { snap: Snapshot }) {
  const [files, setFiles] = useState<[string, number][] | null>(null);
  const [q, setQ] = useState("");
  const [file, setFile] = useState(() => lastByRoot.get(snap.root) ?? "");
  const [story, setStory] = useState<FileStory | null>(null);
  const [openDirs, setOpenDirs] = useState<Record<string, boolean>>({});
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
    lastByRoot.set(snap.root, file);
    // Expand parent directories of the selected file.
    const parts = file.split("/");
    if (parts.length > 1) {
      setOpenDirs((prev) => {
        const next = { ...prev };
        let cur = "";
        for (let i = 0; i < parts.length - 1; i++) {
          cur = cur ? `${cur}/${parts[i]}` : parts[i];
          next[cur] = true;
        }
        return next;
      });
    }
    let live = true;
    call<FileStory>("file_story", { path: snap.root, file }).then((s) => live && setStory(s), complain);
    return () => {
      live = false;
    };
  }, [file, snap.root, revision]);

  const [every, setEvery] = useState(false);
  const { shown, totalMatched } = useMemo(() => {
    const w = q.toLowerCase().trim();
    const noted = (files ?? []).filter(([, n]) => n > 0);
    // Searching looks everywhere. So does a project where nothing is noted yet.
    const pool = w || every || !noted.length ? [...(files ?? [])].sort((x, y) => y[1] - x[1]) : noted;
    const matched = pool.filter(([p]) => p.toLowerCase().includes(w));
    return { shown: matched.slice(0, 400), totalMatched: matched.length };
  }, [files, q, every]);

  const tree = useMemo(() => buildTree(shown), [shown]);

  if (files && !files.length) return <Page title={t("Files")}><Empty title={t("No files to explain yet")}>{t("This works once the project has a saved history. You can start one in Settings.")}</Empty></Page>;

  const toggleDir = (path: string) => setOpenDirs((d) => ({ ...d, [path]: !d[path] }));
  const searching = q.trim().length > 0;

  const renderNodes = (nodes: TreeNode[], depth = 0) =>
    nodes.map((n) => {
      if (n.isDir) {
        const expanded = searching || !!openDirs[n.path];
        return (
          <div key={n.path} className="tree-branch">
            <button type="button" className="tree-dir" aria-expanded={expanded} style={{ paddingLeft: 8 + depth * 16 }} onClick={() => toggleDir(n.path)}>
              <motion.span className="tree-chev" animate={{ rotate: expanded ? 90 : 0 }} transition={spring.quick}><ChevronRight size={12} strokeWidth={1.75} aria-hidden /></motion.span>
              {expanded ? <FolderOpen size={16} strokeWidth={1.75} className="tree-ico" aria-hidden /> : <Folder size={16} strokeWidth={1.75} className="tree-ico" aria-hidden />}
              <span className="clip grow">{n.name}</span>
              {n.notes > 0 && <small aria-label={tn(n.notes, "{n} note", "{n} notes")}>{n.notes}</small>}
            </button>
            {expanded && <div className="tree-kids">{renderNodes(n.children, depth + 1)}</div>}
          </div>
        );
      }
      return (
        <button key={n.path} type="button" className="tree-file" aria-current={n.path === file ? "true" : undefined} title={n.path} style={{ paddingLeft: 28 + depth * 16 }} onClick={() => setFile(n.path)}>
          {n.path === file && <motion.i className="thumb" layoutId="file" transition={spring.quick} style={{ borderRadius: radius[2] }} />}
          <FileText size={16} strokeWidth={1.75} className="tree-ico" aria-hidden />
          <span className="clip grow">{n.name}</span>
          {n.notes > 0 && <small aria-label={tn(n.notes, "{n} note", "{n} notes")}>{n.notes}</small>}
        </button>
      );
    });

  const pick = (ids: string[]) => ids.map((i) => entry(snap, i)).filter((x): x is Entry => !!x);
  const slash = file.lastIndexOf("/") + 1;
  return (
    <div className="split">
      <div className="browse">
        <label><Search size={16} strokeWidth={1.75} aria-hidden /><input placeholder={t("Find a file")} aria-label={t("Find a file")} value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button type="button" className="link" aria-pressed={every} onClick={() => setEvery(!every)}>{every ? t("Only files with notes") : t("Show all files")}</button>
        <nav aria-label={t("Files")} className="tree">
          {renderNodes(tree)}
          {totalMatched > 400 && <p className="hint">{t("Showing first 400 of {n} files. Type to narrow down.", { n: totalMatched })}</p>}
          {files && !shown.length && <p className="soft">{t("No file has “{q}” in its name.", { q })}</p>}
        </nav>
      </div>
      <div className="page">
        <div className="inner story">
          <h1 className="sub">{t("Why is it like this?")}</h1>
          {!story && <Reading>{t("Reading the project's files")}</Reading>}
          {story && story.file === file && (
            <div key={file}>
              <div>
                <h2 className="title">{file.slice(slash)}</h2>
                <p className="soft">
                  {slash > 0 && <span className="mono">{file.slice(0, slash)} </span>}
                  {story.changes.length + story.decisions.length === 0 ? t("No agent has explained this file yet.") : t("Shaped by {list}.", { list: [story.decisions.length && tn(story.decisions.length, "{n} decision", "{n} decisions"), story.changes.length && tn(story.changes.length, "{n} change", "{n} changes")].filter(Boolean).join(` ${t("and")} `) })}
                </p>
              </div>
              {story.rules.map((r) => <p key={r} className="ruled"><b>{t("Red line")}</b><span><Inline text={r} /></span></p>)}
              <Group title={t("Decisions behind it")} list={pick(story.decisions)} text={(e) => part.chosen(e) || part.why(e)} />
              <Group title={t("What changed it")} list={pick(story.changes)} text={(e) => part.why(e) || part.what(e)} />
              <Group title={t("Tried and dropped")} list={pick(story.attempts)} text={part.failed} />
              {(story.unknown > 0 || story.first) && (
                <p className="hint">
                  {story.first && t("First appeared in “{title}”, {date}.", { title: story.first.title, date: new Date(story.first.time * 1000).toLocaleDateString(locale(), { month: "long", day: "numeric", year: "numeric" }) })}
                  {story.unknown > 0 && ` ${tn(story.unknown, "{n} older change without notes.", "{n} older changes without notes.")}`}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Group({ title, list, text }: { title: string; list: Entry[]; text: (e: Entry) => string }) {
  if (!list.length) return null;
  return (
    <section className="part">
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
    </section>
  );
}
