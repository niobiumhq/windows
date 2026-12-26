import { motion } from "motion/react";
import { Download, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { asError, call, isDesktop } from "../lib/api";
import { buildFilm, drawFilm, filmFormat } from "../lib/film";
import { spring } from "../lib/motion";
import { complain, set, toast, useStore } from "../lib/store";
import type { ApiError, Beat, Snapshot } from "../lib/types";
import { Button, CopyButton, Empty, IconButton, Page, Segmented, Switch } from "../parts/ui";

export function Share({ snap }: { snap: Snapshot }) {
  const tab = useStore((s) => s.share);
  return (
    <Page
      title={tab === "passport" ? "Passport" : "Build film"}
      sub={tab === "passport" ? "Everything another AI needs to know about your project. Paste it into any chat." : "Watch your project grow, and share it."}
      actions={<Segmented label="Show" value={tab} onChange={(share) => set({ share })} options={[{ value: "passport", label: "Passport" }, { value: "film", label: "Film" }]} />}
    >
      <motion.div key={tab} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={spring.move}>
        {tab === "passport" ? <Passport snap={snap} /> : <Film snap={snap} />}
      </motion.div>
    </Page>
  );
}

const PARTS = [
  ["done", "What works"],
  ["decisions", "Decisions"],
  ["rules", "Red lines"],
  ["attempts", "Failed ideas"],
  ["next", "Next step"],
] as const;

function Passport({ snap }: { snap: Snapshot }) {
  const [parts, setParts] = useState({ done: true, decisions: true, rules: true, attempts: true, next: true });
  const [text, setText] = useState("");
  const [stop, setStop] = useState<ApiError | null>(null);
  useEffect(() => {
    call<string>("passport", { path: snap.root, parts }).then((t) => (setText(t), setStop(null)), (e) => setStop(asError(e)));
  }, [snap, parts]);
  if (stop) return <Stopped e={stop} />;
  const lines = text.split("\n");
  return (
    <div className="passport">
      <motion.section className="sheet" layout="size" transition={spring.move}>
        <pre tabIndex={0} aria-label="Passport text">{lines.map((l, i) => {
          const m = l.match(/^([A-Z][^:]{2,40}:)(.*)$/);
          return <span key={i}>{m ? <><b>{m[1]}</b>{m[2]}</> : l}{"\n"}</span>;
        })}</pre>
      </motion.section>
      <aside>
        <CopyButton size="big" label="Copy the passport" text={text} />
        <p className="hint">{text.split(/\s+/).filter(Boolean).length} words, checked for passwords and keys.</p>
        <h2 className="sub">What goes in</h2>
        <div className="group">{PARTS.map(([k, label]) => <div key={k} className="item"><span className="grow">{label}</span><Switch label={label} on={parts[k]} onChange={(v) => setParts({ ...parts, [k]: v })} /></div>)}</div>
      </aside>
    </div>
  );
}

const Stopped = ({ e }: { e: ApiError }) => (
  <div className="slip bad" data-stop>
    <b>{e.message}</b>
    {!!e.details?.length && <ul>{e.details.map((d) => <li key={d}>{d}</li>)}</ul>}
  </div>
);

function Film({ snap }: { snap: Snapshot }) {
  const [beats, setBeats] = useState<Beat[] | null>(null);
  const [stop, setStop] = useState<ApiError | null>(null);
  const [titles, setTitles] = useState(true);
  const [name, setName] = useState(snap.name);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scrub = useRef<HTMLInputElement>(null);
  const time = useRef(0);
  const cancel = useRef(false);

  useEffect(() => {
    call<Beat[]>("film", { path: snap.root }).then((b) => (setBeats(b), setStop(null)), (e) => setStop(asError(e)));
  }, [snap]);
  const film = useMemo(() => (beats?.length ? buildFilm(beats, name.trim() || "My project", snap.state.about) : null), [beats, name, snap.state.about]);

  const paint = useCallback(() => {
    const c = canvas.current?.getContext("2d");
    if (!c || !film) return;
    drawFilm(c, film, time.current, titles);
    if (scrub.current) {
      scrub.current.value = String(time.current);
      scrub.current.style.setProperty("--at", `${(time.current / film.seconds) * 100}%`);
    }
  }, [film, titles]);

  useEffect(() => {
    if (!film) return;
    // Rest on the finished structure, the best still image of the project.
    if (!playing && saving === null && time.current === 0) time.current = film.seconds - 0.01;
    void document.fonts.ready.then(paint);
  }, [film, paint, playing, saving]);

  useEffect(() => {
    if (!playing || !film) return;
    if (time.current >= film.seconds - 0.05) time.current = 0;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      time.current = Math.min(film.seconds - 0.01, time.current + Math.min((now - last) / 1000, 0.1));
      last = now;
      paint();
      if (time.current >= film.seconds - 0.02) return setPlaying(false);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, film, paint]);
  useEffect(() => () => void (cancel.current = true), []);

  const save = async () => {
    const f = filmFormat();
    if (!film || !f) return toast("This computer can't save videos. You can still play the film here.", "bad");
    setPlaying(false);
    setSaving(0);
    cancel.current = false;
    const c = document.createElement("canvas");
    c.width = 1920;
    c.height = 1080;
    const ctx = c.getContext("2d")!;
    drawFilm(ctx, film, 0, titles);
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: f.mime, videoBitsPerSecond: 10_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const ended = new Promise((r) => (rec.onstop = r));
    rec.start(500);
    const t0 = performance.now();
    await new Promise<void>((done) => {
      // A timer keeps going when the window is covered, unlike animation frames.
      const i = setInterval(() => {
        const t = (performance.now() - t0) / 1000;
        drawFilm(ctx, film, Math.min(t, film.seconds - 0.01), titles);
        setSaving(Math.min(1, t / film.seconds));
        if (t >= film.seconds || cancel.current) {
          clearInterval(i);
          done();
        }
      }, 1000 / 30);
    });
    rec.stop();
    await ended;
    setSaving(null);
    if (cancel.current) return;
    try {
      const blob = new Blob(chunks, { type: f.mime.split(";")[0] });
      const file = `${name.trim().replace(/[^\p{L}\p{N} _-]/gu, "") || "My project"} build film.${f.ext}`;
      if (isDesktop) {
        const buf = new Uint8Array(await blob.arrayBuffer());
        let bin = "";
        for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode(...buf.subarray(i, i + 32768));
        if (await call<string | null>("save_file", { name: file, data: btoa(bin) })) toast("Your film is saved.");
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
        toast("Your film is saved.");
      }
    } catch (e) {
      complain(e);
    }
  };

  if (stop) return <Stopped e={stop} />;
  if (beats && !beats.length) return <Empty title="The film starts with your first change">Come back when an agent has built something.</Empty>;
  return (
    <>
      <div className="film">
        <canvas ref={canvas} width={1600} height={900} role="img" aria-label={`Animation of how ${name} grew`} onClick={() => saving === null && setPlaying(!playing)} />
        {saving === null ? (
          <div className="controls">
            <IconButton label={playing ? "Pause" : "Play"} icon={playing ? Pause : Play} size={20} disabled={!film} onClick={() => setPlaying(!playing)} />
            <input ref={scrub} type="range" className="scrub" aria-label="Position in the film" min={0} max={film ? film.seconds - 0.01 : 1} step={0.01} defaultValue={0} onChange={(e) => ((time.current = +e.target.value), setPlaying(false), paint())} />
          </div>
        ) : (
          <div className="controls" data-saving>
            <span>Saving your film</span>
            <div role="progressbar" aria-label="Saving your film" aria-valuenow={Math.round(saving * 100)}><i style={{ width: `${saving * 100}%` }} /></div>
            <button type="button" onClick={() => (cancel.current = true)}>Cancel</button>
          </div>
        )}
      </div>
      <div className="filmset">
        <label>Name<input className="field" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
        <label>Show what was built<Switch label="Show what was built" on={titles} onChange={setTitles} /></label>
        <span className="grow" />
        <Button size="big" tone="accent" icon={Download} disabled={!film || saving !== null} onClick={() => void save()}>Save as a video</Button>
      </div>
    </>
  );
}
