import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { asError, call, isDesktop } from "../lib/api";
import { spring } from "../lib/motion";
import { STARTERS } from "../lib/planner";
import { closeProject, complain, refresh, saveSettings, toast, useStore } from "../lib/store";
import { ago, SIZE, TYPES, typeName } from "../lib/text";
import { cap, fromCore, LANGS, msg, NAMES, resolve, t, tn } from "../lib/i18n";
import type { ApiError, InstallOptions, InstallPlan, Inspect, Profile, Snapshot } from "../lib/types";
import { Button, Fold, Page, Segmented, Switch, useDialog } from "../parts/ui";
import { FileCard } from "./Setup";
import { chooseIcon, ProjectIcon } from "../parts/ProjectIcon";

export function Settings({ snap }: { snap: Snapshot }) {
  const s = useStore((x) => x.settings);
  const boot = useStore((x) => x.boot);
  return (
    <Page title={t("Settings")} wide>
      <section className="part pref">
        <h2>{t("Appearance")}</h2><div>
        <div className="looks" role="radiogroup" aria-label={t("Appearance")}>
          {([["system", msg("Automatic")], ["light", msg("Light")], ["dark", msg("Dark")]] as const).map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={s.theme === v} onClick={() => saveSettings({ theme: v })}>
              <span className={`tiny ${v}`} aria-hidden>{(v === "system" ? ["light", "dark"] : [v]).map((t) => <span key={t} className={t}><i /><i /><i /></span>)}</span>
              {t(label)}
            </button>
          ))}
        </div>
        <div className="group">
          <div className="item"><span className="grow"><b>{t("Language")}</b><small>{t("Automatic follows the language of Windows.")}</small></span><select className="field tool-pick" aria-label={t("Language")} value={s.language ?? "system"} onChange={(e) => saveSettings({ language: e.target.value })}><option value="system">{t("Automatic")} ({NAMES[resolve("system")]})</option>{LANGS.map((l) => <option key={l} value={l}>{NAMES[l]}</option>)}</select></div>
          {isDesktop && <div className="item"><span className="grow"><b>{t("Size")}</b><small>{t("Automatic makes everything bigger on a television or a 4K screen.")}</small></span><select className="field tool-pick" aria-label={t("Size")} value={s.scale} onChange={(e) => saveSettings({ scale: e.target.value })}><option value="auto">{t("Automatic")}</option>{[100, 125, 150, 175, 200].map((p) => <option key={p} value={String(p)}>{p}%</option>)}</select></div>}
          <div className="item"><span className="grow"><b>{t("Motion")}</b><small>{t("Automatic does what Windows does.")}</small></span><Segmented label={t("Motion")} value={s.motion} onChange={(motion) => saveSettings({ motion })} options={[{ value: "system", label: t("Automatic") }, { value: "full", label: t("Full") }, { value: "reduced", label: t("Reduced") }]} /></div>
        </div></div>
      </section>
      <section className="part pref">
        <h2>{t("In the background")}</h2><div>
        <div className="group">
          {isDesktop && <div className="item"><span className="grow"><b>{t("Quick thought")}</b><small>{t("Press Ctrl+Alt+N anywhere to leave a note.")}</small></span><Switch label={t("Quick thought")} on={s.quick} onChange={(quick) => saveSettings({ quick })} /></div>}
          {isDesktop && <div className="item"><span className="grow"><b>{t("Stay open in the tray")}</b><small>{t("Closing the window keeps the shortcut and notifications working.")}</small></span><Switch label={t("Keep running in tray when closed")} on={s.minimizeToTray} onChange={(minimizeToTray) => saveSettings({ minimizeToTray })} /></div>}
          <div className="item">
            <span className="grow"><b>{t("Notifications")}</b><small>{t("Tell me when something waits for me.")}</small></span>
            <Switch
              label={t("Notifications")}
              on={s.notify}
              onChange={(notify) => {
                if (notify && !isDesktop && "Notification" in window && Notification.permission === "default") void Notification.requestPermission();
                saveSettings({ notify });
              }}
            />
          </div>
        </div></div>
      </section>
      <section className="part pref">
        <h2>{t("Sync and tidying")}</h2><div>
        <div className="group">
          <div className="item"><span className="grow"><b>{t("Get the newest version")}</b><small>{t("Downloads what your agents and other computers sent. Niobium sends nothing.")}</small></span><Switch label={t("Get the newest version")} on={s.autoSync} onChange={(autoSync) => saveSettings({ autoSync })} /></div>
          <div className="item">
            <span className="grow"><b>{t("Clean up done tasks")}</b><small>{t("Delete tasks you confirmed as done, after a while.")}</small></span>
            <Segmented
              label={t("Clean up done tasks")}
              value={String(s.pruneDays)}
              onChange={(v) => saveSettings({ pruneDays: Number(v) })}
              options={[{ value: "0", label: t("Never") }, ...[7, 14, 30].map((d) => ({ value: String(d), label: tn(d, "{n} day", "{n} days") }))]}
            />
          </div>
        </div></div>
      </section>
      {isDesktop && <section className="part pref">
        <h2>{t("Agents")}</h2><div>
        <div className="group">
          {isDesktop && (
            <div className="item">
              <span className="grow"><b>{t("Open my agent")}</b><small>{t("Copies the request and opens this tool in the project.")}</small></span>
              <select className="field tool-pick" aria-label={t("Agent tool to launch")} value={s.launchTool} onChange={(e) => saveSettings({ launchTool: e.target.value })}>
                <option value="">{t("Just copy")}</option>
                <option value="Antigravity">Antigravity</option>
                <option value="Claude Code">Claude Code</option>
                <option value="Codex">Codex</option>
                <option value="Cursor">Cursor</option>
                <option value="VS Code">VS Code</option>
                <option value="Terminal">Terminal</option>
              </select>
            </div>
          )}
        </div></div>
      </section>}
      <Planner profiles={s.profiles} />
      <Project snap={snap} />
      <Removed snap={snap} />
      <footer className="about">
        <ThemeLogo size={48} />
        <p><b>Niobium {boot?.version}</b><br />{t("Free and open source under the MIT licence. No account, no tracking.")}</p>
        <Button size="small" onClick={() => void call("open_url", { url: "https://github.com/niobiumorg/windows/releases" }).catch(complain)}>{t("Look for updates")}</Button>
      </footer>
    </Page>
  );
}

function Planner({ profiles }: { profiles: Profile[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const save = (p: Profile[]) => saveSettings({ profiles: p });
  const put = (id: string, x: Partial<Profile>) => save(profiles.map((p) => (p.id === id ? { ...p, ...x } : p)));
  const flip = (a: string[], v: string) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
  const add = (p: Omit<Profile, "id">) => {
    const id = crypto.randomUUID();
    save([...profiles, { ...p, id }]);
    setOpen(id);
  };
  const missing = STARTERS.filter((x) => !profiles.some((p) => p.name === x.name));
  return (
    <section className="part pref">
      <h2>{t("Model planner")}</h2><div>
      <p className="soft">{t("Say which AI tools you use and what each is good at. Niobium learns from your real “Works” verdicts and uses your order as the tie-breaker.")}</p>
      {profiles.length > 0 && (
        <div className="group">
          <AnimatePresence initial={false}>
            {profiles.map((p, i) => (
              <motion.div key={p.id} className="fold" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring.quick}>
                <div className="item">
                  <button type="button" className="grow" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
                    <b>{[p.name || t("New tool"), p.model].filter(Boolean).join(", ")}</b>
                    <small>{[p.sizes.length ? t("{sizes} tasks", { sizes: cap(p.sizes.map((x) => t(SIZE[x]).toLocaleLowerCase()).join(` ${t("and")} `)) }) : t("Any size"), p.types.length ? p.types.map(typeName).join(", ") : t("any kind")].join(", ")}</small>
                  </button>
                  {i > 0 && <Button size="small" tone="quiet" onClick={() => save(profiles.map((x, j) => (j === i - 1 ? p : j === i ? profiles[i - 1] : x)))}>{t("Move up")}</Button>}
                  <Switch label={t("Use {name}", { name: p.name })} on={p.on} onChange={(on) => put(p.id, { on })} />
                </div>
                <Fold open={open === p.id}>
                  <div className="profile">
                    <input className="field" aria-label={t("Tool")} placeholder={t("Tool, like Codex")} value={p.name} onChange={(e) => put(p.id, { name: e.target.value })} />
                    <input className="field" aria-label={t("Model")} placeholder={t("Model (optional)")} value={p.model} onChange={(e) => put(p.id, { model: e.target.value })} />
                    <span>{t("Good for tasks that are")}</span>
                    <div className="picks">{["S", "M", "L"].map((x) => <button key={x} type="button" className="pick" aria-pressed={p.sizes.includes(x)} onClick={() => put(p.id, { sizes: flip(p.sizes, x) })}>{t(SIZE[x])}</button>)}</div>
                    <span>{t("and about")}</span>
                    <div className="picks">{TYPES.map((x) => <button key={x} type="button" className="pick" aria-pressed={p.types.includes(x)} onClick={() => put(p.id, { types: flip(p.types, x) })}>{typeName(x)}</button>)}</div>
                    <input className="field all" aria-label={t("Note")} placeholder={t("A note to yourself, like “included in my plan until May”")} value={p.note} onChange={(e) => put(p.id, { note: e.target.value })} />
                    <Button size="small" tone="quiet" className="red" onClick={() => save(profiles.filter((x) => x.id !== p.id))}>{t("Remove this tool")}</Button>
                  </div>
                </Fold>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      <div className="picks under">
        {missing.map((m) => <Button key={m.name} size="small" icon={Plus} onClick={() => add(m)}>{m.name}</Button>)}
        <Button size="small" icon={Plus} onClick={() => add({ name: "", model: "", sizes: [], types: [], note: "", on: true })}>{t("Something else")}</Button>
      </div></div>
    </section>
  );
}

const REPAIR_TOOLS = [
  ["claude", "Claude Code"],
  ["codex", "Codex"],
  ["antigravity", "Antigravity"],
  ["cursor", "Cursor"],
  ["copilot", "GitHub Copilot"],
  ["gemini", "Gemini CLI"],
] as const;

function Project({ snap }: { snap: Snapshot }) {
  const [plan, setPlan] = useState<InstallPlan | null>(null);
  const [mode, setMode] = useState<"update" | "remove" | null>(null);
  const [keep, setKeep] = useState<string[]>([]);
  const [stop, setStop] = useState<ApiError | null>(null);
  const [del, setDel] = useState(false);
  const [tools, setTools] = useState<Record<string, boolean>>({ claude: true, codex: true, antigravity: true, cursor: false, copilot: false, gemini: false });
  const buildOptions = (t: Record<string, boolean>): InstallOptions => ({
    name: snap.name,
    about: snap.state.about,
    first_task: "",
    rules: [],
    claude: !!t.claude,
    codex: !!t.codex,
    antigravity: !!t.antigravity,
    cursor: !!t.cursor,
    copilot: !!t.copilot,
    gemini: !!t.gemini,
    instructions: true,
    key_guard: false,
    private: false,
    removed: {},
  });
  const loadUpdatePlan = async (t: Record<string, boolean>) => {
    setStop(null);
    try {
      const p = await call<InstallPlan>("install_plan", { path: snap.root, options: buildOptions(t) });
      setPlan(p);
    } catch (e) {
      setStop(asError(e));
    }
  };
  const look = async (m: "update" | "remove", force = false) => {
    if (!force && mode === m) return setMode(null);
    setStop(null);
    setPlan(null);
    setMode(m);
    try {
      if (m === "remove") {
        const p = await call<InstallPlan>("uninstall_plan", { path: snap.root });
        setPlan(p);
        setKeep(p.files.filter((f) => f.edited).map((f) => f.path));
      } else {
        const info = await call<Inspect>("inspect", { path: snap.root });
        const found = new Set([...(info.detected_tools ?? []), ...(info.installed_tools ?? []).map((x) => x.id)]);
        const next = Object.fromEntries(REPAIR_TOOLS.map(([id]) => [id, found.size ? found.has(id) : ["claude", "codex", "antigravity"].includes(id)]));
        setTools(next);
        await loadUpdatePlan(next);
      }
    } catch (e) {
      setStop(asError(e));
    }
  };
  const toggleTool = (id: string) => {
    const next = { ...tools, [id]: !tools[id] };
    setTools(next);
    void loadUpdatePlan(next);
  };
  const run = async () => {
    if (!plan) return;
    try {
      if (mode === "remove") await call("uninstall", { path: snap.root, fingerprint: plan.fingerprint, keep });
      else await call("install", { path: snap.root, options: buildOptions(tools), fingerprint: plan.fingerprint });
      toast(mode === "remove" ? t("Removed. Your notes in niobium are still here.") : t("Up to date."));
      setMode(null);
      await refresh();
    } catch (e) {
      complain(e);
      void look(mode!, true);
    }
  };
  const history = async () => {
    try {
      await call("start_history", { path: snap.root });
      toast(t("This project has a history now."));
      await refresh();
    } catch (e) {
      complain(e);
    }
  };
  return (
    <section className="part pref">
      <h2>{t("This project")}</h2><div>
      <div className="group">
        <div className="item"><span className="grow"><b>{snap.name}</b><small className="mono read">{snap.root}</small></span><Button size="small" onClick={() => void call("reveal", { path: snap.root }).catch(complain)}>{t("Open folder")}</Button></div>
        <div className="item">
          <span className="project-choice" aria-hidden><ProjectIcon root={snap.root} name={snap.name} /></span>
          <span className="grow"><b>{t("Project icon")}</b><small>{t("Shown in the corner. An SVG or PNG file, kept with the notes.")}</small></span>
          <Button size="small" onClick={() => void call<string | null>("pick_image", { title: t("Choose a picture") }).then((file) => (file ? chooseIcon(snap.root, file) : undefined)).catch(complain)}>{t("Choose file")}</Button>
          <Button size="small" tone="quiet" onClick={() => void chooseIcon(snap.root, "").catch(complain)}>{t("Automatic")}</Button>
        </div>
        {!snap.git.available && <div className="item"><span className="grow"><b>{t("Start a history")}</b><small>{t("Keeps every saved version, so that undo works. Uses Git on this computer.")}</small></span><Button size="small" onClick={() => void history()}>{t("Start")}</Button></div>}
        <div className="fold">
          <div className="item"><span className="grow"><b>{t("Agent instructions")}</b><small>{t("The skill and the lines in AGENTS.md")}</small></span><Button size="small" aria-expanded={mode === "update"} onClick={() => void look("update")}>{t("Repair or update")}</Button><Button size="small" aria-expanded={mode === "remove"} onClick={() => void look("remove")}>{t("Remove")}</Button></div>
          <Fold open={!!mode}>
            <div className="profile one">
              {mode === "update" && (
                <div className="picks" role="group" aria-label={t("AI tools")}>
                  {REPAIR_TOOLS.map(([id, label]) => (
                    <button key={id} type="button" className="pick" aria-pressed={!!tools[id]} onClick={() => toggleTool(id)}>{label}</button>
                  ))}
                </div>
              )}
              {stop && <p className="slip bad">{fromCore(stop.message)}</p>}
              {plan && !plan.files.length && <p className="slip">{mode === "remove" ? t("Nothing to remove.") : t("Everything is in place and up to date.")}</p>}
              {plan?.files.map((f) => (
                <div key={f.path}>
                  <FileCard f={f} />
                  {f.edited && <label className="keep"><input type="checkbox" checked={keep.includes(f.path)} onChange={(e) => setKeep(e.target.checked ? [...keep, f.path] : keep.filter((k) => k !== f.path))} />{t("You changed this text yourself. Keep it.")}</label>}
                </div>
              ))}
              {plan?.notes.map((n) => <p key={n} className="slip">{fromCore(n)}</p>)}
              {!!plan?.files.length && <div className="acts"><Button tone="accent" disabled={plan.files.length === keep.length && mode === "remove"} onClick={() => void run()}>{mode === "remove" ? tn(plan.files.length - keep.length, "Remove from {n} file", "Remove from {n} files") : tn(plan.files.length, "Update {n} file", "Update {n} files")}</Button><Button tone="quiet" onClick={() => setMode(null)}>{t("Cancel")}</Button></div>}
            </div>
          </Fold>
        </div>
        <div className="item"><span className="grow"><b>{t("Delete the project's notes")}</b><small>{t("Removes everything Niobium knows about this project. Your code is never touched.")}</small></span><Button size="small" tone="quiet" className="red" onClick={() => setDel(true)}>{t("Delete…")}</Button></div>
      </div>
      {createPortal(<AnimatePresence>{del && <Delete snap={snap} close={() => setDel(false)} />}</AnimatePresence>, document.body)}</div>
    </section>
  );
}

function Delete({ snap, close }: { snap: Snapshot; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  useDialog(ref, close);
  const run = async () => {
    setBusy(true);
    try {
      const p = await call<InstallPlan>("uninstall_plan", { path: snap.root });
      const mine = p.files.filter((f) => f.edited).map((f) => f.path);
      if (p.files.length > mine.length) await call("uninstall", { path: snap.root, fingerprint: p.fingerprint, keep: mine });
      await call<string>("delete_data", { path: snap.root, confirm: text });
      await call("forget", { path: snap.root });
      closeProject();
      toast(mine.length ? t("The notes are deleted. A backup is on this computer, your code is unchanged, and your edited agent instructions were kept.") : t("The notes are deleted. A backup is on this computer, and your code is unchanged."));
    } catch (e) {
      complain(e);
      setBusy(false);
    }
  };
  return (
    <>
      <motion.div className="veil" onClick={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div ref={ref} role="alertdialog" aria-modal aria-label={t("Delete the project's notes")} tabIndex={-1} className="alert glass" initial={{ opacity: 0, scale: 0.96, x: "-50%", y: "-50%" }} animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }} exit={{ opacity: 0, scale: 0.96, x: "-50%", y: "-50%", transition: { duration: 0.14 } }} transition={spring.open}>
        <h2>{t("Delete all notes of “{name}”?", { name: snap.name })}</h2>
        <p className="soft">{tn(snap.entries.length, "This removes {n} note, your red lines and the agent instructions. A backup stays on this computer.", "This removes {n} notes, your red lines and the agent instructions. A backup stays on this computer.")} {snap.git.available && t("Older versions remain in the project's history.")}</p>
        <label>{t("Type “{name}” to confirm", { name: snap.name })}<input data-autofocus className="field" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <div className="acts"><Button size="big" onClick={close}>{t("Cancel")}</Button><Button size="big" tone="bad" disabled={busy || text.trim() !== snap.name.trim()} onClick={() => void run()}>{t("Delete the notes")}</Button></div>
      </motion.div>
    </>
  );
}

/** Returns whether the resolved UI theme is dark. */
export function useResolvedDark() {
  const { theme } = useStore((s) => s.settings);
  const [sysDark, setSysDark] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const d = matchMedia("(prefers-color-scheme: dark)");
    const f = () => setSysDark(d.matches);
    d.addEventListener("change", f);
    return () => d.removeEventListener("change", f);
  }, []);
  return theme === "system" ? sysDark : theme === "dark";
}

export function ThemeLogo({ size = 44 }: { size?: number }) {
  const isDark = useResolvedDark();
  return <img src={isDark ? "/icon.svg" : "/icon-light.svg"} alt="" width={size} height={size} />;
}

/** Applies the theme and motion choice to the page and the native window. */
export function useAppearance() {
  const { motion } = useStore((s) => s.settings);
  const isDark = useResolvedDark();
  const [calm, setCalm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const c = matchMedia("(prefers-reduced-motion: reduce)");
    const f = () => setCalm(c.matches);
    c.addEventListener("change", f);
    return () => c.removeEventListener("change", f);
  }, []);
  const reduced = motion === "reduced" || (motion === "system" && calm);
  useEffect(() => {
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    document.documentElement.dataset.motion = reduced ? "reduced" : "full";
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (link) link.href = isDark ? "/icon.svg" : "/icon-light.svg";
  }, [isDark, reduced]);
  return reduced;
}

/** Notes taken out by hand can be put back. */
function Removed({ snap }: { snap: Snapshot }) {
  const [list, setList] = useState<{ key: string; title: string; at: string }[]>([]);
  const load = () => void call<typeof list>("removed", { path: snap.root }).then(setList, () => setList([]));
  useEffect(load, [snap.root, snap.revision]);
  if (!list.length) return null;
  return (
    <section className="part pref">
      <h2>{t("Recently removed")}</h2><div>
      <div className="group">
        {list.slice(0, 20).map((r) => (
          <div key={r.key} className="item">
            <span className="grow"><b>{r.title}</b><small>{ago(r.at)}</small></span>
            <Button size="small" onClick={() => void call("restore_removed", { path: snap.root, key: r.key }).then(async () => (toast(t("It's back."), "ok"), await refresh(), load()), complain)}>{t("Bring back")}</Button>
          </div>
        ))}
      </div></div>
    </section>
  );
}
