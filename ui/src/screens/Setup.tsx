import { motion, useReducedMotionConfig } from "motion/react";
import { Check, ChevronRight, Minus, Undo2, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { asError, call, isDesktop } from "../lib/api";
import { arrive, spring } from "../lib/motion";
import { complain, openProject, refreshBoot, set, toast, useStore } from "../lib/store";
import { ago } from "../lib/text";
import { cap, fromCore, msg, parts, t, tn } from "../lib/i18n";
import type { ApiError, FilePlan, InstallOptions, InstallPlan, Inspect, Review } from "../lib/types";
import { chooseIcon } from "../parts/ProjectIcon";
import { Button, CopyButton, Fold, IconButton, Reading, Switch } from "../parts/ui";
import { COMMON_RULES } from "./Memory";
import { useResolvedDark } from "./Settings";

export async function pickProject() {
  try {
    const path = await call<string | null>("pick_folder", { title: t("Choose your project folder") });
    if (path) await openProject(path);
  } catch (e) {
    complain(e);
  }
}

/** Theme-aware Niobium 3-plate Monolith N mark: light style in Light Mode, bright titanium in Dark Mode. */
export function Sign({ size = 200, done }: { size?: number; done?: boolean }) {
  const calm = useReducedMotionConfig();
  const isDark = useResolvedDark();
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
    <span className="brand" ref={ref} aria-hidden>
      <motion.i initial={{ opacity: done || calm ? 1 : 0, scale: done || calm ? 1 : 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={spring.move} />
      <motion.img
        src={isDark ? "/icon.svg" : "/icon-light.svg"}
        alt=""
        width={size}
        height={size}
        initial={calm || done ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.88 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={spring.open}
        style={{ borderRadius: Math.round(size * 0.22), position: "relative" }}
      />
    </span>
  );
}

export function Welcome() {
  const boot = useStore((s) => s.boot);
  const known = boot?.projects ?? [];
  const wait = (i: number) => (known.length ? arrive(i) : { ...arrive(i), transition: { ...spring.move, delay: 0.24 + i * 0.06 } });
  return (
    <main className="alone center">
      <div className="flow">
        <Sign size={known.length ? 80 : 128} done={known.length > 0} />
        <motion.h1 className="huge" {...wait(0)}>{t("Your project remembers")}</motion.h1>
        <motion.p className="lead" {...wait(1)}>{t("What changed, why, and what comes next. Kept inside your project, so any AI agent can pick up where the last one stopped.")}</motion.p>
        <motion.div className="acts" {...wait(2)}>
          <Button size="big" tone="accent" onClick={() => void pickProject()}>{t("Choose your project")}</Button>
        </motion.div>
        {!isDesktop && <PathField />}
        {known.length > 0 && (
          <motion.section className="part" {...wait(3)}>
            <h2>{t("Your projects")}</h2>
            {known.slice(0, 6).map((p) => (
              <div key={p.root} className="task">
                <button type="button" className="line" disabled={!p.exists} onClick={() => void openProject(p.root).catch(complain)}><span className="grow"><b>{p.name}</b><small>{p.exists ? t("Opened {when}", { when: ago(p.opened) }) : t("This folder has moved or was deleted")}</small></span></button>
                <IconButton label={t("Remove {name} from this list", { name: p.name })} icon={X} onClick={() => void call("forget", { path: p.root }).then(refreshBoot, complain)} />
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
  return <input className="field dev" aria-label={t("Project path")} placeholder={t("Development: type a folder path")} value={p} onChange={(e) => setP(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void openProject(p).catch(complain)} />;
}

// ---------------------------------------------------------------- setting up

const START: InstallOptions = { name: "", about: "", first_task: "", rules: [], claude: true, codex: true, antigravity: true, cursor: false, copilot: false, gemini: false, instructions: true, key_guard: false, private: false, removed: {} };

export function Setup({ path }: { path: string }) {
  const [info, setInfo] = useState<Inspect | null>(null);
  const [stop, setStop] = useState<ApiError | null>(null);
  const load = useCallback(() => call<Inspect>("inspect", { path }).then(setInfo, (e) => setStop(asError(e))), [path]);
  useEffect(() => void load(), [load]);
  if (stop) return <main className="alone center"><div className="flow"><h1 className="title">{t("This folder can't be opened")}</h1><p className="lead">{fromCore(stop.message)}</p><div className="acts"><Button size="big" onClick={() => set({ setup: null })}>{t("Back")}</Button></div></div></main>;
  if (!info) return <Reading>{t("Looking at the folder")}</Reading>;
  return info.tracked && !info.approved ? <Trust info={info} /> : <OneScreenSetup info={info} reload={load} />;
}

/** The tools Niobium can set a project up for, and the file each one reads. */
const TOOLS = [
  { id: "claude", name: "Claude Code", skill: ".claude/skills" },
  { id: "codex", name: "Codex", skill: ".agents/skills" },
  { id: "antigravity", name: "Antigravity", skill: ".agents/skills" },
  { id: "cursor", name: "Cursor", file: ".cursor/rules/niobium.mdc" },
  { id: "copilot", name: "GitHub Copilot", file: ".github/copilot-instructions.md" },
  { id: "gemini", name: "Gemini CLI", file: "GEMINI.md" },
] as const;
const USUAL: string[] = ["claude", "codex", "antigravity"];

/** One calm screen with good defaults and auto-detected AI tools. Every added line stays visible before writing. */
function OneScreenSetup({ info, reload }: { info: Inspect; reload: () => Promise<void> }) {
  const inProject = info.detected_tools ?? [];
  const onComputer = new Map((info.installed_tools ?? []).map((x) => [x.id, x]));
  const available = (id: string) => onComputer.has(id) || inProject.includes(id);
  const hasAny = TOOLS.some((x) => available(x.id));
  // What can be used here comes first. The order is fixed when the screen opens.
  const tools = [...TOOLS].sort((a, b) => Number(available(b.id)) - Number(available(a.id)));
  const [o, setO] = useState<InstallOptions>({
    ...START,
    rules: [t(COMMON_RULES[0])],
    name: info.name,
    about: info.about,
    ...Object.fromEntries(TOOLS.map((x) => [x.id, hasAny ? available(x.id) : USUAL.includes(x.id)])),
  });
  const [more, setMore] = useState(false);
  const [otherTools, setOtherTools] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [icon, setIcon] = useState("");
  const [plan, setPlan] = useState<InstallPlan | null>(null);
  const [stop, setStop] = useState<ApiError | null>(null);
  const put = (p: Partial<InstallOptions>) => setO((x) => ({ ...x, ...p, ...(p.rules && { removed: { ...x.removed, "niobium/RULES.md": [] } }) }));

  useEffect(() => {
    call<InstallPlan>("install_plan", { path: info.root, options: o }).then(
      (p) => (setPlan(p), setStop(null)),
      (e) => (setStop(asError(e)), setPlan(null)),
    );
  }, [o, info]);

  const install = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      await call("install", { path: info.root, options: o, fingerprint: plan.fingerprint });
      // The picture is a nicety: a bad one must not undo the setup.
      if (icon) await chooseIcon(info.root, icon).catch(complain);
      setDone(true);
    } catch (e) {
      complain(e);
      setPlan(await call<InstallPlan>("install_plan", { path: info.root, options: o }).catch(() => null));
    }
    setBusy(false);
  };

  if (done) {
    return <main className="alone"><div className="flow steps-flow"><Finished root={info.root} /></div></main>;
  }

  return (
    <main className="alone">
      <div className="flow steps-flow setup-one">
        <Title sub={t("Name your project, pick your AI tools, and review the files below. You can change red lines and details any time.")}>{t("Set up Niobium")}</Title>
        <div className="form">
          <label>{t("Name")}<input value={o.name} onChange={(e) => put({ name: e.target.value })} /></label>
          <label>{t("In one sentence")}<input autoFocus placeholder={t("What this project is for (optional)")} value={o.about} onChange={(e) => put({ about: e.target.value })} /></label>
        </div>

        <div className="group">
          <div className="item">
            <span className="grow"><b>{t("Project icon")}</b><small className={icon ? "mono" : ""}>{icon || t("Optional. Without one, Niobium looks for it in the project.")}</small></span>
            <Button size="small" onClick={() => void call<string | null>("pick_image", { title: t("Choose a picture") }).then((file) => file && setIcon(file), complain)}>{t("Choose file")}</Button>
          </div>
        </div>

        <h2 className="sub">{t("AI tools")} {onComputer.size > 0 && <span className="soft">({tn(onComputer.size, "{n} found on this computer", "{n} found on this computer")})</span>}</h2>
        <div className="group">
          {(hasAny && !otherTools ? tools.filter((x) => available(x.id) || !!o[x.id]) : tools).map((x) => {
            const here = onComputer.get(x.id);
            const where = here ? (here.app && here.cli ? t("Installed: app and command line") : here.app ? t("Installed: app") : t("Installed: command line")) : inProject.includes(x.id) ? t("Detected") : "";
            const what = "skill" in x ? t("adds skill to {path}", { path: x.skill }) : t("adds {path}", { path: x.file });
            return <Toggle key={x.id} title={x.name} text={where ? `${where} (${what})` : cap(what)} on={!!o[x.id]} set={(v) => put({ [x.id]: v })} />;
          })}
          <Toggle title={t("Shared AGENTS.md")} text={t("A few lines in AGENTS.md so “continue” is enough")} on={o.instructions} set={(instructions) => put({ instructions })} />
        </div>
        {hasAny && tools.some((x) => !available(x.id) && !o[x.id]) && (
          <button type="button" className="link" aria-expanded={otherTools} onClick={() => setOtherTools(!otherTools)}>
            {otherTools ? t("Hide other tools") : t("Show other tools")}
          </button>
        )}

        <div>
          <button type="button" className="row-link" aria-expanded={more} onClick={() => setMore(!more)}>
            <span className="grow">{more ? t("Hide extra options") : t("Red lines, first task, and history options")}</span>
            <motion.span animate={{ rotate: more ? 90 : 0 }} transition={spring.quick}><ChevronRight size={16} strokeWidth={1.75} aria-hidden /></motion.span>
          </button>
          <Fold open={more}>
            <div className="setup-extra">
              <div className="form">
                <label>{t("First task (optional)")}<input placeholder={t("What should happen next?")} value={o.first_task} onChange={(e) => put({ first_task: e.target.value })} /></label>
              </div>
              <Rules o={o} put={put} />
              <HistoryOptions o={o} put={put} info={info} plan={plan} reload={reload} />
            </div>
          </Fold>
        </div>

        <Preview o={o} put={put} plan={plan} stop={stop} />
      </div>
      <footer className="assist glass">
        <Button size="big" tone="quiet" aria-label={t("Back")} onClick={() => set({ setup: null })}>{t("Cancel")}</Button>
        <span className="grow" />
        <Button size="big" tone="accent" disabled={busy || !plan || !o.name.trim()} onClick={() => void install()}>{busy ? t("Adding…") : plan?.files.length ? tn(plan.files.length, "Add {n} file", "Add {n} files") : t("Finish")}</Button>
      </footer>
    </main>
  );
}

type P = { o: InstallOptions; put: (p: Partial<InstallOptions>) => void };
const Title = ({ children, sub }: { children: ReactNode; sub: ReactNode }) => (
  <header className="ask"><h1 className="huge">{children}</h1><p className="lead">{sub}</p></header>
);

function Rules({ o, put }: P) {
  const [text, setText] = useState("");
  const add = () => text.trim() && (put({ rules: [...o.rules, text.trim()] }), setText(""));
  const common = COMMON_RULES.map((r) => t(r));
  const own = o.rules.filter((r) => !common.includes(r));
  return (
    <>
      <h2 className="sub">{t("Red lines")}</h2>
      <div className="group">
        {[...common, ...own].map((r) => {
          const on = o.rules.includes(r);
          return (
            <button key={r} type="button" role="checkbox" aria-checked={on} className="item" onClick={() => put({ rules: on ? o.rules.filter((x) => x !== r) : [...o.rules, r] })}>
              <span className="tick red">{on && <motion.span initial={{ scale: 0.2 }} animate={{ scale: 1 }} transition={spring.pop}><Check size={12} strokeWidth={3} aria-hidden /></motion.span>}</span>
              <span className="grow">{r}</span>
            </button>
          );
        })}
        <div className="item entry">
          <input placeholder={t("Add your own")} aria-label={t("Add your own red line")} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <Button size="small" disabled={!text.trim()} onClick={add}>{t("Add")}</Button>
        </div>
      </div>
    </>
  );
}

const Toggle = ({ title, text, on, set: change, disabled }: { title: string; text: ReactNode; on: boolean; set: (v: boolean) => void; disabled?: boolean }) => (
  <div className="item"><span className="grow"><b>{title}</b><small>{text}</small></span><Switch label={title} on={on} onChange={change} disabled={disabled} /></div>
);

function HistoryOptions({ o, put, info, plan, reload }: P & { info: Inspect; plan: InstallPlan | null; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try {
      const r = await call<{ files: number; left_out: { file: string; why: string }[] }>("start_history", { path: info.root });
      toast(r.left_out.length ? `${tn(r.files, "Saved {n} file.", "Saved {n} files.")} ${t("Left out: {list}", { list: r.left_out.map((x) => `${x.file} (${fromCore(x.why)})`).join(", ") })}` : tn(r.files, "Saved the first snapshot with {n} file.", "Saved the first snapshot with {n} files."));
      await reload();
    } catch (e) {
      complain(e);
    }
    setBusy(false);
  };
  return (
    <>
      <h2 className="sub">{t("History")}</h2>
      {!info.has_git ? (
        <div className="slip wait">
          <p><b>{t("This project has no history yet.")}</b> {t("A history keeps every saved version, so you can always undo.")}</p>
          <div className="acts"><Button tone="accent" disabled={busy} onClick={() => void start()}>{busy ? t("Saving…") : t("Start a history")}</Button><span className="soft">{t("Uses Git, on this computer only. Passwords and large files are left out.")}</span></div>
        </div>
      ) : (
        <div className="group">
          <Toggle title={t("Stop commits that contain a key")} text={plan && !plan.guard_available ? t("Not available, because this project already has its own check.") : t("A small check on this computer, before anything is saved to the history.")} on={o.key_guard} disabled={plan ? !plan.guard_available : false} set={(key_guard) => put({ key_guard })} />
          <Toggle title={t("Keep the notes private")} text={t("The niobium folder stays on this computer and out of the history. Other people and computers won't see it.")} on={o.private} set={(p) => put({ private: p })} />
        </div>
      )}
      {!info.git_program && (
        <div className="slip">
          <p><b>{t("Git isn't installed on this computer.")}</b> {t("The app works without it, but agents need it to save their work.")} <button type="button" className="link" onClick={() => void call("open_url", { url: "https://git-scm.com/downloads/win" })}>{t("Get it for free")}</button></p>
        </div>
      )}
    </>
  );
}

const WHERE = { create: msg("New file"), add: msg("Adds lines"), update: msg("Updates"), "remove-lines": msg("Removes lines"), delete: msg("Removes the file") };

export function FileCard({ f, cut, start, there }: { f: FilePlan; cut?: (i: number) => void; start?: boolean; there?: boolean }) {
  const [on, setOn] = useState(!!start);
  const kept = f.lines.filter((l) => l.kept).length;
  return (
    <div className="group file">
      <button type="button" className="item" aria-expanded={on} onClick={() => setOn(!on)}>
        <span className="grow"><b className="mono">{f.path}</b><small>{fromCore(f.why)}</small></span>
        <small>{there ? tn(kept, "{n} line", "{n} lines") : t(WHERE[f.action])}{cut && f.action !== "delete" ? `, ${tn(kept, "{n} line", "{n} lines")}` : ""}</small>
        <motion.span className="unfold" animate={{ rotate: on ? 90 : 0 }} transition={spring.quick}><ChevronRight size={16} strokeWidth={1.75} aria-hidden /></motion.span>
      </button>
      <Fold open={on}>
        <ul className="lines mono">
          {f.lines.map((l, i) => (
            <li key={i} className={cut && !l.kept ? "off" : ""}>
              {cut && (l.removable ? (
                <button type="button" className="cut" aria-label={l.kept ? t("Leave out line {n}", { n: i + 1 }) : t("Add line {n} back", { n: i + 1 })} title={l.kept ? t("Leave this line out") : t("Add it back")} onClick={() => cut(i)}>{l.kept ? <Minus size={12} aria-hidden /> : <Undo2 size={12} aria-hidden />}</button>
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
      <Title sub={t("Open a file to read every line. Leave out any line you don't want. Your own text is never changed, and a backup is kept.")}>{t("This is all that gets added")}</Title>
      {stop && <div className="slip bad"><b>{fromCore(stop.message)}</b>{stop.details?.map((d) => <p key={d} className="mono">{d}</p>)}</div>}
      <div className="files">
        {plan?.files.map((f) => <FileCard key={f.path} f={f} start={f.action === "add"} cut={f.lines.some((l) => l.removable) ? cut(f.path) : undefined} />)}
        {plan && !plan.files.length && <p className="soft">{t("Everything is already in place.")}</p>}
        {plan?.notes.map((n) => <p key={n} className="slip">{fromCore(n)}</p>)}
        {plan?.has_git && !o.private && (
          <p className="slip"><b>{t("These notes become part of the project.")}</b> {plan.remote ? parts<ReactNode>("If {remote} is public, anyone can read them.", { remote: <span key="r" className="mono">{plan.remote}</span> }) : t("If you publish the project, anyone can read them.")} {t("You can keep them private under history options above.")}</p>
        )}
      </div>
    </>
  );
}

function Finished({ root }: { root: string }) {
  return (
    <div className="finished">
      <Sign size={128} />
      <motion.h1 className="huge" {...arrive(5)}>{t("Your project has a memory")}</motion.h1>
      <motion.p className="lead" {...arrive(6)}>{t("Paste this first request into your agent. It looks around and describes the project in plain words. After that, “continue” is enough.")}</motion.p>
      <motion.div className="acts" {...arrive(7)}>
        <Button size="big" onClick={() => void openProject(root).catch(complain)}>{t("Open the project")}</Button>
        <CopyButton size="big" label={t("Copy the first request")} text={() => call<string>("helper_prompt", { kind: "first", detail: "" })} />
      </motion.div>
    </div>
  );
}

// ------------------------------------------------------- someone else's project

function Trust({ info }: { info: Inspect }) {
  const [r, setR] = useState<Review | null>(null);
  useEffect(() => void call<Review>("review", { path: info.root }).then(setR, complain), [info]);
  if (!r) return <Reading>{t("Reading its instructions")}</Reading>;
  const parts: [string, string][] = [...(r.rules.trim() ? [["niobium/RULES.md", r.rules] as [string, string]] : []), ...r.instructions];
  const ruleCount = r.rules.split("\n").filter((l) => /^\s*[-*]\s+\S/.test(l)).length;
  return (
    <main className="alone">
      <div className="flow steps-flow">
        <Title sub={<>{r.entries > 0 ? tn(r.entries, "“{name}” already has {n} note and instructions that agents follow.", "“{name}” already has {n} notes and instructions that agents follow.", { name: info.name }) : t("“{name}” already has instructions that agents follow.", { name: info.name })} {t("Read them before you trust them, especially if you downloaded the project.")}</>}>{t("Do you know this project?")}</Title>
        <div className="slip">
          <b>{t("What you are agreeing to")}</b>
          <p>{t("Agents opened in this folder will follow {rules} and {files}. Open any file below to read the exact lines.", { rules: tn(ruleCount, "{n} red line", "{n} red lines"), files: tn(r.instructions.length, "{n} instruction file", "{n} instruction files") })}</p>
        </div>
        <div className="files">
          {parts.map(([path, text], i) => <FileCard key={path} there start={i === 0} f={{ path, group: "project", action: "create", why: path.endsWith("RULES.md") ? msg("Limits for agents") : msg("What agents are told to do"), edited: false, lines: text.trimEnd().split("\n").map((t) => ({ text: t.replace(/\r$/, ""), kept: true, removable: false })) }} />)}
        </div>
        <p className="hint">{t("Until you approve, nothing from this project is shown or copied. Niobium can't stop an agent that you open in this folder yourself.")}</p>
      </div>
      <footer className="assist glass">
        <Button size="big" tone="quiet" onClick={() => set({ setup: null })}>{t("Not now")}</Button>
        <span className="grow" />
        <Button size="big" tone="accent" onClick={() => void call("approve", { path: info.root }).then(() => openProject(info.root)).catch(complain)}>{t("I trust this project")}</Button>
      </footer>
    </main>
  );
}
