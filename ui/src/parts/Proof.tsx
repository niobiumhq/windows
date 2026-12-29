import { AnimatePresence, motion } from "motion/react";
import { Columns2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { call, fileToBase64 } from "../lib/api";
import { radius, spring } from "../lib/motion";
import { act, get } from "../lib/store";
import { waiting } from "../lib/text";
import type { Entry } from "../lib/types";
import { Button, IconButton, useDialog } from "./ui";
import { t } from "../lib/i18n";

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
      <span className="float"><motion.img className="shot" layoutId={id} src={url} alt={alt} decoding="sync" transition={spring.open} style={{ borderRadius: radius[3] }} /></span>
    </span>
  );
}

export function Proof({ entry, editable }: { entry: Entry; editable?: boolean }) {
  const items = useProof(entry);
  const [zoom, setZoom] = useState<ProofItem | null>(null);
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(50);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [hero, ...more] = items?.filter((i) => i.kind === "image") ?? [];
  const texts = items?.filter((i) => i.kind === "text") ?? [];
  const canCompare = !!hero && more.length > 0;

  const add = async (files: Iterable<File>) => {
    setBusy(true);
    for (const f of files) {
      const name = f.name && f.name !== "image.png" ? f.name : "screenshot.png";
      await act("attach_proof", { id: entry.id, name, data: await fileToBase64(f) }, t("Proof added."));
    }
    setBusy(false);
  };
  // Pasting a screenshot anywhere on the page adds it.
  const paste = useRef(add);
  paste.current = add;
  useEffect(() => {
    if (!editable) return;
    const on = (e: ClipboardEvent) => {
      if (e.defaultPrevented || (e.target as HTMLElement | null)?.closest("input,textarea,.wrong")) return;
      if (e.clipboardData?.files.length) void paste.current([...e.clipboardData.files]);
    };
    document.addEventListener("paste", on);
    return () => document.removeEventListener("paste", on);
  }, [editable]);

  return (
    <section
      className="proof"
      aria-label={t("Proof")}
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
      {canCompare && compare ? (
        <div className="compare">
          <div className="compare-stage">
            <img src={more[0].url!} alt={nice(more[0].file)} className="compare-base" />
            <img src={hero.url!} alt={nice(hero.file)} className="compare-top" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
            <i className="compare-line" style={{ left: `${split}%` }} aria-hidden />
            <input type="range" className="compare-range" min={0} max={100} value={split} aria-label={t("Compare slider")} onChange={(e) => setSplit(Number(e.target.value))} />
          </div>
          <div className="compare-bar">
            <small>{nice(hero.file)}</small>
            <Button size="small" tone="quiet" icon={Columns2} onClick={() => setCompare(false)}>{t("Exit compare")}</Button>
            <small>{nice(more[0].file)}</small>
          </div>
        </div>
      ) : (
        <>
          {hero && <button type="button" className="hero" aria-label={t("Enlarge {name}", { name: nice(hero.file) })} onClick={() => setZoom(hero)}><Picture url={hero.url!} alt={nice(hero.file)} id={`shot-${hero.file}`} /></button>}
          {canCompare && <div className="acts"><Button size="small" tone="quiet" icon={Columns2} onClick={() => setCompare(true)}>{t("Compare before and after")}</Button></div>}
          {more.length > 0 && (
            <div className="shots">
              {more.map((i) => <button key={i.file} type="button" aria-label={t("Enlarge {name}", { name: nice(i.file) })} onClick={() => setZoom(i)}><Picture url={i.url!} alt={nice(i.file)} id={`shot-${i.file}`} /></button>)}
            </div>
          )}
        </>
      )}
      {texts.map((x) => (
        <figure key={x.file}>
          <pre className="log mono" tabIndex={0}>{x.text?.trim()}</pre>
          <figcaption>{t("{name}, as the agent recorded it", { name: nice(x.file) })}</figcaption>
        </figure>
      ))}
      {editable && (
        <p className="add">
          {items && !items.length && (waiting(entry) ? t("The agent attached no proof, so look closely when you try this.") : t("No proof was attached."))}{" "}
          <input ref={input} type="file" hidden multiple accept=".png,.jpg,.jpeg,.webp,.txt,.log,.md" onChange={(e) => (e.target.files && void add([...e.target.files]), (e.target.value = ""))} />
          <button type="button" className="link" disabled={busy} onClick={() => input.current?.click()}>{busy ? t("Adding…") : t("Add a screenshot")}</button>{t(", or paste it here.")}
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
    <motion.div ref={ref} role="dialog" aria-modal aria-label={nice(item.file)} tabIndex={-1} className="lightbox night" onClick={close}>
      <motion.i initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={spring.quick} />
      <motion.img layoutId={`shot-${item.file}`} src={item.url} alt={nice(item.file)} transition={spring.open} />
      <IconButton label={t("Close")} icon={X} onClick={close} />
    </motion.div>
  );
}
