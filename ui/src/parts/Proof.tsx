import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { call, fileToBase64 } from "../lib/api";
import { spring } from "../lib/motion";
import { act, get } from "../lib/store";
import { waiting } from "../lib/text";
import type { Entry } from "../lib/types";
import { IconButton, useDialog } from "./ui";

export type ProofItem = { file: string; kind: "image" | "text" | "other"; url?: string; text?: string };
const cache = new Map<string, Promise<ProofItem>>();
const ready = new Map<string, ProofItem[]>();

function load(path: string, file: string): Promise<ProofItem> {
  const k = path + file;
  if (!cache.has(k)) {
    const p = call<Omit<ProofItem, "file">>("proof", { path, file }).then((r) => ({ file, ...r }));
    p.catch(() => cache.delete(k));
    cache.set(k, p);
    if (cache.size > 40) cache.delete(cache.keys().next().value!);
  }
  return cache.get(k)!;
}

export function useProof(e: Entry | undefined, only?: "first-image"): ProofItem[] | null {
  const root = get().snap?.root ?? "";
  const id = e?.id;
  const stamp = e?.proof.join("|");
  const key = `${root}|${id}|${stamp}|${only}`;
  // A picture that was loaded before is there from the first frame.
  const [items, setItems] = useState<ProofItem[] | null>(() => ready.get(key) ?? null);
  useEffect(() => {
    let live = true;
    const path = root;
    if (!id || !path) return setItems([]);
    call<string[]>("proof_files", { path, id })
      .then((files) => {
        const want = only ? files.filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f)).slice(0, 1) : files.slice(0, 12);
        return Promise.all(want.map((f) => load(path, f).catch(() => null)));
      })
      .then((r) => {
        const all = r.filter((x): x is ProofItem => !!x);
        ready.set(key, all);
        if (ready.size > 24) ready.delete(ready.keys().next().value!);
        if (live) setItems(all);
      })
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [root, id, key, only]);
  return items;
}

const nice = (f: string) => (f.split("/").pop() ?? f).replace(/\.\w+$/, "").replace(/[-_]+/g, " ");

/** A picture in front of its own colours. The whole picture, never a crop: it is evidence. */
export function Picture({ url, alt, id }: { url: string; alt: string; id?: string }) {
  return (
    <span className="picture">
      <span className="hazebox" aria-hidden><img className="haze" src={url} alt="" decoding="sync" /></span>
      <span className="float"><motion.img className="shot" layoutId={id} src={url} alt={alt} decoding="sync" transition={spring.open} style={{ borderRadius: 12 }} /></span>
    </span>
  );
}

export function Proof({ entry, editable }: { entry: Entry; editable?: boolean }) {
  const items = useProof(entry);
  const [zoom, setZoom] = useState<ProofItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [hero, ...more] = items?.filter((i) => i.kind === "image") ?? [];
  const texts = items?.filter((i) => i.kind === "text") ?? [];

  const add = async (files: Iterable<File>) => {
    setBusy(true);
    for (const f of files) {
      const name = f.name && f.name !== "image.png" ? f.name : "screenshot.png";
      await act("attach_proof", { id: entry.id, name, data: await fileToBase64(f) }, "Proof added.");
    }
    setBusy(false);
  };
  // Pasting a screenshot anywhere on the page adds it.
  const paste = useRef(add);
  paste.current = add;
  useEffect(() => {
    if (!editable) return;
    const on = (e: ClipboardEvent) => e.clipboardData?.files.length && void paste.current([...e.clipboardData.files]);
    document.addEventListener("paste", on);
    return () => document.removeEventListener("paste", on);
  }, [editable]);

  return (
    <section
      className="proof"
      aria-label="Proof"
      data-over={over || undefined}
      onDragOver={(e) => editable && (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        if (!editable) return;
        e.preventDefault();
        setOver(false);
        void add([...e.dataTransfer.files]);
      }}
    >
      {hero && <button type="button" className="hero" aria-label={`Enlarge ${nice(hero.file)}`} onClick={() => setZoom(hero)}><Picture url={hero.url!} alt={nice(hero.file)} id={`shot-${hero.file}`} /></button>}
      {more.length > 0 && (
        <div className="shots">
          {more.map((i) => <button key={i.file} type="button" aria-label={`Enlarge ${nice(i.file)}`} onClick={() => setZoom(i)}><Picture url={i.url!} alt={nice(i.file)} id={`shot-${i.file}`} /></button>)}
        </div>
      )}
      {texts.map((t) => (
        <figure key={t.file}>
          <pre className="log mono" tabIndex={0}>{t.text?.trim()}</pre>
          <figcaption>{nice(t.file)}, as the agent recorded it</figcaption>
        </figure>
      ))}
      {editable && (
        <p className="add">
          {items && !items.length && (waiting(entry) ? "The agent attached no proof, so look closely when you try this. " : "No proof was attached. ")}
          <input ref={input} type="file" hidden multiple accept=".png,.jpg,.jpeg,.webp,.txt,.log" onChange={(e) => (e.target.files && void add([...e.target.files]), (e.target.value = ""))} />
          <button type="button" className="link" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Adding…" : "Add a screenshot"}</button>, or paste it here.
        </p>
      )}
      {createPortal(<AnimatePresence>{zoom && <Lightbox item={zoom} close={() => setZoom(null)} />}</AnimatePresence>, document.body)}
    </section>
  );
}

function Lightbox({ item, close }: { item: ProofItem; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, close);
  return (
    <motion.div ref={ref} role="dialog" aria-modal aria-label={nice(item.file)} tabIndex={-1} className="lightbox" onClick={close} initial={{ backgroundColor: "rgba(0,0,0,0)" }} animate={{ backgroundColor: "rgba(0,0,0,0.88)" }} exit={{ backgroundColor: "rgba(0,0,0,0)" }}>
      <motion.img layoutId={`shot-${item.file}`} src={item.url} alt={nice(item.file)} transition={spring.open} />
      <IconButton label="Close" icon={X} onClick={close} />
    </motion.div>
  );
}
