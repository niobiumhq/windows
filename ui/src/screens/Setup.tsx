import { AnimatePresence, motion, useReducedMotionConfig } from "motion/react";
import { Check, ChevronRight, Minus, Undo2, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { asError, call, isDesktop } from "../lib/api";
import { arrive, spring } from "../lib/motion";
import { complain, openProject, refreshBoot, set, toast, useStore } from "../lib/store";
import { ago, plural } from "../lib/text";
import type { ApiError, FilePlan, InstallOptions, InstallPlan, Inspect, Review } from "../lib/types";
import { Button, CopyButton, Fold, IconButton, Switch } from "../parts/ui";
import { COMMON_RULES } from "./Memory";

export async function pickProject() {
  try {
    const path = await call<string | null>("pick_folder");
    if (path) await openProject(path);
  } catch (e) {
    complain(e);
  }
}

export async function openSample() {
  try {
    await openProject(await call<string>("sample"));
  } catch (e) {
    complain(e);
  }
}

/** The three strokes of the sign, drawn like handwriting: what was, why, what comes next. */
export function Sign({ size = 200, done }: { size?: number; done?: boolean }) {
  const calm = useReducedMotionConfig();
  const draw = (delay: number, duration: number) => ({ initial: { pathLength: calm || done ? 1 : 0 }, animate: { pathLength: 1 }, transition: { duration, delay, ease: [0.45, 0, 0.2, 1] as const } });
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (calm) return;
    const on = (e: PointerEvent) => {
      ref.current?.style.setProperty("--h", (e.clientX / innerWidth - 0.5).toFixed(3));
      ref.current?.style.setProperty("--v", (e.clientY / innerHeight - 0.5).toFixed(3));
    };
    window.addEventListener("pointermove", on);
    return () => window.removeEventListener("pointermove", on);
  }, [calm]);
  return (
    <span className="sign" ref={ref} aria-hidden>
      <motion.i initial={{ opacity: done || calm ? 0.4 : 0, scale: done || calm ? 1 : 0.6 }} animate={{ opacity: 0.4, scale: 1 }} transition={{ duration: 0.9, delay: 0.85 }} />
    <svg width={size} height={size} viewBox="220 170 584 684" fill="none" strokeWidth="128" strokeLinecap="round" aria-hidden>
      <defs>
        <linearGradient id="sa" x1="300" y1="250" x2="420" y2="790" gradientUnits="userSpaceOnUse"><stop stopColor="#57d3c6" /><stop offset=".55" stopColor="#3b8ff3" /><stop offset="1" stopColor="#2f4fe0" /></linearGradient>
        <linearGradient id="sb" x1="330" y1="280" x2="700" y2="760" gradientUnits="userSpaceOnUse"><stop stopColor="#4a7dfb" /><stop offset=".5" stopColor="#9a5ae0" /><stop offset="1" stopColor="#e0559b" /></linearGradient>
        <linearGradient id="sc" x1="700" y1="240" x2="700" y2="790" gradientUnits="userSpaceOnUse"><stop stopColor="#ffc765" /><stop offset=".6" stopColor="#f78a5c" /><stop offset="1" stopColor="#e0559b" /></linearGradient>
      </defs>
      <motion.path stroke="url(#sa)" d="M330 726V298" {...draw(0.1, 0.4)} />
      <motion.path stroke="url(#sc)" d="M694 726V298" {...draw(0.86, 0.4)} />
      <motion.path stroke="url(#sb)" d="M330 298l364 428" {...draw(0.46, 0.44)} />
    </svg>
    </span>
  );
}

export function Welcome() {
  const boot = useStore((s) => s.boot);
  const [busy, setBusy] = useState(false);
  const known = boot?.projects ?? [];
  const wait = (i: number) => (known.length ? arrive(i) : { ...arrive(i), transition: { ...spring.move, delay: 1 + i * 0.07 } });
  return (
    <main className="alone center">
      <div className="flow">
        <Sign size={known.length ? 96 : 168} done={known.length > 0} />
        <motion.h1 className="huge" {...wait(0)}>Your project remembers</motion.h1>
        <motion.p className="lead" {...wait(1)}>What changed, why, and what comes next. Kept inside your project, so any AI agent can pick up where the last one stopped.</motion.p>
        <motion.div className="acts" {...wait(2)}>
          <Button size="big" disabled={busy} onClick={() => (setBusy(true), void openSample().finally(() => setBusy(false)))}>{busy ? "Planting…" : "Try the sample"}</Button>
          <Button size="big" tone="accent" onClick={() => void pickProject()}>Choose your project</Button>
        </motion.div>
        {!isDesktop && <PathField />}
        {known.length > 0 && (
          <motion.section className="part" {...wait(3)}>
            <h2>Your projects</h2>
            {known.slice(0, 6).map((p) => (
              <div key={p.root} className="task">
                <button type="button" className="line" disabled={!p.exists} onClick={() => void openProject(p.root).catch(complain)}><span className="grow"><b>{p.name}</b><small>{p.exists ? `Opened ${ago(p.opened)}` : "This folder has moved or was deleted"}</small></span></button>
                <IconButton label={`Remove ${p.name} from this list`} icon={X} size={15} onClick={() => void call("forget", { path: p.root }).then(refreshBoot, complain)} />
              </div>
            ))}
          </motion.section>
        )}
      </div>
    </main>
  );
}

/** Only in the browser version used for development. */
function PathField() {
  const [p, setP] = useState("");
  return <input className="field dev" aria-label="Project path" placeholder="Development: type a folder path" value={p} onChange={(e) => setP(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void openProject(p).catch(complain)} />;
}

// ---------------------------------------------------------------- setting up

const START: InstallOptions = { name: "", about: "", first_task: "", rules: ["Don't add libraries without asking me."], claude: true, codex_antigravity: true, instructions: true, key_guard: false, private: false, removed: {} };

export function Setup({ path }: { path: string }) {
  const [info, setInfo] = useState<Inspect | null>(null);
  const [stop, setStop] = useState<ApiError | null>(null);
  const load = useCallback(() => call<Inspect>("inspect", { path }).then(setInfo, (e) => setStop(asError(e))), [path]);
  useEffect(() => void load(), [load]);
  if (stop) return <main className="alone center"><div className="flow"><h1 className="title">This folder can't be opened</h1><p className="lead">{stop.message}</p><div className="acts"><Button size="big" onClick={() => set({ setup: null })}>Back</Button></div></div></main>;
  if (!info) return null;
  return info.tracked && !info.approved ? <Trust info={info} /> : <Steps info={info} reload={load} />;
}

const slide = {
  enter: (d: number) => ({ opacity: 0, x: 120 * d }),
  here: { opacity: 1, x: 0 },
  leave: (d: number) => ({ opacity: 0, x: -120 * d }),
};

function Steps({ info, reload }: { info: Inspect; reload: () => Promise<void> }) {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [o, setO] = useState<InstallOptions>({ ...START, name: info.name, about: info.about });
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<InstallPlan | null>(null);
  const [stop, setStop] = useState<ApiError | null>(null);
  const move = (n: number) => (setDir(n > step ? 1 : -1), setStep(n));
  // Lines are left out by number, so a new list of rules starts with all of them.
  const put = (p: Partial<InstallOptions>) => setO((x) => ({ ...x, ...p, ...(p.rules && { removed: { ...x.removed, "niobium/RULES.md": [] } }) }));

  useEffect(() => {
    if (step !== 2 && step !== 3) return;
    call<InstallPlan>("install_plan", { path: info.root, options: o }).then((p) => (setPlan(p), setStop(null)), (e) => (setStop(asError(e)), setPlan(null)));
  }, [step, o, info]);

  const install = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      await call("install", { path: info.root, options: o, fingerprint: plan.fingerprint });
      move(4);
    } catch (e) {
      complain(e);
      setPlan(await call<InstallPlan>("install_plan", { path: info.root, options: o }).catch(() => null));
    }
    setBusy(false);
  };

  const pages = [
    <About key="a" o={o} put={put} />,
    <Rules key="r" o={o} put={put} />,
    <Choices key="c" o={o} put={put} info={info} plan={plan} reload={reload} />,
    <Preview key="p" o={o} put={put} plan={plan} stop={stop} />,
    <Finished key="f" root={info.root} />,
  ];
  return (
    <main className="alone">
      <div className="flow steps-flow">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div key={step} custom={dir} variants={slide} initial="enter" animate="here" exit="leave" transition={spring.move}>
            {pages[step]}
          </motion.div>
        </AnimatePresence>
      </div>
      {step < 4 && (
        <footer className="assist glass">
          <Button size="big" tone="quiet" aria-label="Back" onClick={() => (step ? move(step - 1) : set({ setup: null }))}>{step ? "Back" : "Cancel"}</Button>
          <div className="dots" role="img" aria-label={`Step ${step + 1} of 4`}>{[0, 1, 2, 3].map((i) => <motion.i key={i} animate={{ width: i === step ? 22 : 7, opacity: i <= step ? 1 : 0.25 }} transition={spring.quick} />)}</div>
          {step < 3 ? (
            <Button size="big" tone="accent" disabled={step === 0 && !o.name.trim()} onClick={() => move(step + 1)}>Continue</Button>
          ) : (
            <Button size="big" tone="accent" disabled={busy || !plan} onClick={() => void install()}>{busy ? "Adding…" : plan?.files.length ? `Add ${plural(plan.files.length, "file")}` : "Finish"}</Button>
          )}
        </footer>
      )}
    </main>
  );
}

type P = { o: InstallOptions; put: (p: Partial<InstallOptions>) => void };
const Title = ({ children, sub }: { children: ReactNode; sub: ReactNode }) => (
  <header className="ask"><h1 className="huge">{children}</h1><p className="lead">{sub}</p></header>
);

function About({ o, put }: P) {
  return (
    <>
      <Title sub="Agents read this first, so they know what they are working on.">What are you building?</Title>
      <div className="form">
        <label>Name<input value={o.name} onChange={(e) => put({ name: e.target.value })} /></label>
        <label>In one sentence<input autoFocus placeholder="A habit tracker where every habit is a plant" value={o.about} onChange={(e) => put({ about: e.target.value })} /></label>
        <label>What should happen next?<input placeholder="Add a page where I can rename habits (optional)" value={o.first_task} onChange={(e) => put({ first_task: e.target.value })} /></label>
      </div>
    </>
  );
}

function Rules({ o, put }: P) {
  const [text, setText] = useState("");
  const add = () => text.trim() && (put({ rules: [...o.rules, text.trim()] }), setText(""));
  const own = o.rules.filter((r) => !COMMON_RULES.includes(r));
  return (
    <>
      <Title sub="These are your red lines. Every agent has to respect them, and you can change them at any time.">What must agents never do?</Title>
      <div className="group">
        {[...COMMON_RULES, ...own].map((r) => {
          const on = o.rules.includes(r);
          return (
            <button key={r} type="button" role="checkbox" aria-checked={on} className="item" onClick={() => put({ rules: on ? o.rules.filter((x) => x !== r) : [...o.rules, r] })}>
              <span className="tick red">{on && <motion.span initial={{ scale: 0.2 }} animate={{ scale: 1 }} transition={spring.pop}><Check size={14} strokeWidth={3.4} aria-hidden /></motion.span>}</span>
              <span className="grow">{r}</span>
            </button>
          );
        })}
        <div className="item entry">
          <input placeholder="Add your own" aria-label="Add your own red line" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <Button size="small" disabled={!text.trim()} onClick={add}>Add</Button>
        </div>
      </div>
    </>
  );
}

const Toggle = ({ title, text, on, set: change, disabled }: { title: string; text: ReactNode; on: boolean; set: (v: boolean) => void; disabled?: boolean }) => (
  <div className="item"><span className="grow"><b>{title}</b><small>{text}</small></span><Switch label={title} on={on} onChange={change} disabled={disabled} /></div>
);

function Choices({ o, put, info, plan, reload }: P & { info: Inspect; plan: InstallPlan | null; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try {
      const r = await call<{ files: number; left_out: { file: string; why: string }[] }>("start_history", { path: info.root });
      toast(r.left_out.length ? `Saved ${plural(r.files, "file")}. Left out: ${r.left_out.map((x) => `${x.file} (${x.why})`).join(", ")}` : `Saved the first snapshot with ${plural(r.files, "file")}.`);
      await reload();
    } catch (e) {
      complain(e);
    }
    setBusy(false);
  };
  return (
    <>
      <Title sub="They all share the same memory, so you can switch whenever you like.">Which agents do you use?</Title>
      <div className="group">
        <Toggle title="Claude Code" text="Adds a skill to .claude/skills" on={o.claude} set={(claude) => put({ claude })} />
        <Toggle title="Codex and Antigravity" text="Adds a skill to .agents/skills" on={o.codex_antigravity} set={(codex_antigravity) => put({ codex_antigravity })} />
        <Toggle title="Instruction file" text="A few lines in AGENTS.md, so that the word “continue” is enough" on={o.instructions} set={(instructions) => put({ instructions })} />
      </div>
      <h2 className="sub">History</h2>
      {!info.has_git ? (
        <div className="slip wait">
          <p><b>This project has no history yet.</b> A history keeps every saved version, so you can always undo.</p>
          <div className="acts"><Button tone="accent" disabled={busy} onClick={() => void start()}>{busy ? "Saving…" : "Start a history"}</Button><span className="soft">Uses Git, on this computer only. Passwords and large files are left out.</span></div>
        </div>
      ) : (
        <div className="group">
          <Toggle title="Stop commits that contain a key" text={plan && !plan.guard_available ? "Not available, because this project already has its own check." : "A small check on this computer, before anything is saved to the history."} on={o.key_guard} disabled={plan ? !plan.guard_available : false} set={(key_guard) => put({ key_guard })} />
          <Toggle title="Keep the notes private" text="The niobium folder stays on this computer and out of the history. Other people and computers won't see it." on={o.private} set={(p) => put({ private: p })} />
        </div>
      )}
      {!info.git_program && (
        <div className="slip">
          <p><b>Git isn't installed on this computer.</b> The app works without it, but agents need it to save their work. <button type="button" className="link" onClick={() => void call("open_url", { url: "https://git-scm.com/downloads/win" })}>Get it for free</button></p>
        </div>
      )}
    </>
  );
}

const WHERE = { create: "New file", add: "Adds lines", update: "Updates", "remove-lines": "Removes lines", delete: "Removes the file" };

export function FileCard({ f, cut, start, there }: { f: FilePlan; cut?: (i: number) => void; start?: boolean; there?: boolean }) {
  const [on, setOn] = useState(!!start);
  const kept = f.lines.filter((l) => l.kept).length;
  return (
    <div className="group file">
      <button type="button" className="item" aria-expanded={on} onClick={() => setOn(!on)}>
        <span className="grow"><b className="mono">{f.path}</b><small>{f.why}</small></span>
        <small>{there ? plural(kept, "line") : WHERE[f.action]}{cut && f.action !== "delete" ? `, ${plural(kept, "line")}` : ""}</small>
        <motion.span className="turn" animate={{ rotate: on ? 90 : 0 }} transition={spring.quick}><ChevronRight size={17} aria-hidden /></motion.span>
      </button>
      <Fold open={on}>
        <ul className="lines mono">
          {f.lines.map((l, i) => (
            <li key={i} className={cut && !l.kept ? "off" : ""}>
              {cut && (l.removable ? (
                <button type="button" className="cut" aria-label={l.kept ? `Leave out line ${i + 1}` : `Add line ${i + 1} back`} title={l.kept ? "Leave this line out" : "Add it back"} onClick={() => cut(i)}>{l.kept ? <Minus size={13} aria-hidden /> : <Undo2 size={13} aria-hidden />}</button>
              ) : <span className="cut" data-no />)}
              <span>{l.text || " "}</span>
            </li>
          ))}
        </ul>
      </Fold>
    </div>
  );
}

function Preview({ o, put, plan, stop }: P & { plan: InstallPlan | null; stop: ApiError | null }) {
  const cut = (path: string) => (i: number) => {
    const now = o.removed[path] ?? [];
    put({ removed: { ...o.removed, [path]: now.includes(i) ? now.filter((x) => x !== i) : [...now, i] } });
  };
  return (
    <>
      <Title sub="Open a file to read every line. Leave out any line you don't want. Your own text is never changed, and a backup is kept.">This is all that gets added</Title>
      {stop && <div className="slip bad"><b>{stop.message}</b>{stop.details?.map((d) => <p key={d} className="mono">{d}</p>)}</div>}
      <div className="files">
        {plan?.files.map((f) => <FileCard key={f.path} f={f} start={f.action === "add"} cut={f.lines.some((l) => l.removable) ? cut(f.path) : undefined} />)}
        {plan && !plan.files.length && <p className="soft">Everything is already in place.</p>}
        {plan?.notes.map((n) => <p key={n} className="slip">{n}</p>)}
        {plan?.has_git && !o.private && (
          <p className="slip"><b>These notes become part of the project.</b> {plan.remote ? <>If <span className="mono">{plan.remote}</span> is public, anyone can read them.</> : "If you publish the project, anyone can read them."} You can keep them private one step back.</p>
        )}
      </div>
    </>
  );
}

function Finished({ root }: { root: string }) {
  return (
    <div className="finished">
      <Sign size={150} />
      <motion.h1 className="huge" {...arrive(5)}>Your project has a memory</motion.h1>
      <motion.p className="lead" {...arrive(6)}>Paste this first request into your agent. It looks around and describes the project in plain words. After that, “continue” is enough.</motion.p>
      <motion.div className="acts" {...arrive(7)}>
        <Button size="big" onClick={() => void openProject(root).catch(complain)}>Open the project</Button>
        <CopyButton size="big" label="Copy the first request" text={() => call<string>("helper_prompt", { kind: "first", detail: "" })} />
      </motion.div>
    </div>
  );
}

// ------------------------------------------------------- someone else's project

function Trust({ info }: { info: Inspect }) {
  const [r, setR] = useState<Review | null>(null);
  useEffect(() => void call<Review>("review", { path: info.root }).then(setR, complain), [info]);
  if (!r) return null;
  const parts: [string, string][] = [...(r.rules.trim() ? [["niobium/RULES.md", r.rules] as [string, string]] : []), ...r.instructions];
  return (
    <main className="alone">
      <div className="flow steps-flow">
        <Title sub={<>“{info.name}” already has {r.entries > 0 && `${plural(r.entries, "note")} and `}instructions that agents follow. Read them before you trust them, especially if you downloaded the project.</>}>Do you know this project?</Title>
        <div className="files">
          {parts.map(([path, text], i) => <FileCard key={path} there start={i === 0} f={{ path, group: "project", action: "create", why: path.endsWith("RULES.md") ? "Limits for agents" : "What agents are told to do", edited: false, lines: text.trimEnd().split("\n").map((t) => ({ text: t.replace(/\r$/, ""), kept: true, removable: false })) }} />)}
        </div>
        <p className="hint">Until you approve, nothing from this project is shown or copied. Niobium can't stop an agent that you open in this folder yourself.</p>
      </div>
      <footer className="assist glass">
        <Button size="big" tone="quiet" onClick={() => set({ setup: null })}>Not now</Button>
        <span className="grow" />
        <Button size="big" tone="accent" onClick={() => void call("approve", { path: info.root }).then(() => openProject(info.root)).catch(complain)}>I trust this project</Button>
      </footer>
    </main>
  );
}
