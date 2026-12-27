import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { asError, call, isDesktop } from "../lib/api";
import { spring } from "../lib/motion";
import { STARTERS } from "../lib/planner";
import { closeProject, complain, refresh, saveSettings, toast, useStore } from "../lib/store";
import { ago, plural, SIZE, TYPES, typeName } from "../lib/text";
import type { ApiError, InstallOptions, InstallPlan, Profile, Snapshot } from "../lib/types";
import { Button, Fold, Page, Segmented, Switch, useDialog } from "../parts/ui";
import { FileCard } from "./Setup";

export function Settings({ snap }: { snap: Snapshot }) {
  const s = useStore((x) => x.settings);
  const boot = useStore((x) => x.boot);
  return (
    <Page title="Settings" wide>
      <section className="part pref">
        <h2>Look</h2><div>
        <div className="looks" role="radiogroup" aria-label="Appearance">
          {([["system", "Automatic"], ["light", "Light"], ["dark", "Dark"]] as const).map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={s.theme === v} onClick={() => saveSettings({ theme: v })}>
              <span className={`tiny ${v}`} aria-hidden>{(v === "system" ? ["light", "dark"] : [v]).map((t) => <span key={t} className={t}><i /><i /><i /></span>)}</span>
              {label}
            </button>
          ))}
        </div>
        <div className="group">
          <div className="item"><span className="grow"><b>Motion</b><small>Automatic does what Windows does.</small></span><Segmented label="Motion" value={s.motion} onChange={(motion) => saveSettings({ motion })} options={[{ value: "system", label: "Automatic" }, { value: "full", label: "Full" }, { value: "reduced", label: "Reduced" }]} /></div>
        </div></div>
      </section>
      <section className="part pref">
        <h2>In the background</h2><div>
        <div className="group">
          {isDesktop && <div className="item"><span className="grow"><b>Quick thought</b><small>Press Ctrl+Alt+N anywhere to leave a note.</small></span><Switch label="Quick thought" on={s.quick} onChange={(quick) => saveSettings({ quick })} /></div>}
          {isDesktop && <div className="item"><span className="grow"><b>Stay open in the tray</b><small>Closing the window keeps the shortcut and notifications working.</small></span><Switch label="Keep running in tray when closed" on={s.minimizeToTray} onChange={(minimizeToTray) => saveSettings({ minimizeToTray })} /></div>}
          <div className="item">
            <span className="grow"><b>Notifications</b><small>Tell me when something waits for me.</small></span>
            <Switch
              label="Notifications"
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
        <h2>Sync and tidying</h2><div>
        <div className="group">
          <div className="item"><span className="grow"><b>Get the newest version</b><small>Downloads what your agents and other computers sent. Niobium sends nothing.</small></span><Switch label="Get the newest version" on={s.autoSync} onChange={(autoSync) => saveSettings({ autoSync })} /></div>
          <div className="item">
            <span className="grow"><b>Clean up done tasks</b><small>Delete tasks you confirmed as done, after a while.</small></span>
            <Segmented
              label="Clean up done tasks"
              value={String(s.pruneDays)}
              onChange={(v) => saveSettings({ pruneDays: Number(v) })}
              options={[{ value: "0", label: "Never" }, { value: "7", label: "7 days" }, { value: "14", label: "14 days" }, { value: "30", label: "30 days" }]}
            />
          </div>
        </div></div>
      </section>
      {isDesktop && <section className="part pref">
        <h2>Agents</h2><div>
        <div className="group">
          {isDesktop && (
            <div className="item">
              <span className="grow"><b>Open my agent</b><small>Copies the request and opens this tool in the project.</small></span>
              <select className="field tool-pick" aria-label="Agent tool to launch" value={s.launchTool} onChange={(e) => saveSettings({ launchTool: e.target.value })}>
                <option value="">Just copy</option>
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
        <p><b>Niobium {boot?.version}</b><br />Free and open source under the MIT licence. No account, no tracking.</p>
        <Button size="small" onClick={() => void call("open_url", { url: "https://github.com/natekk8/context/releases" }).catch(complain)}>Look for updates</Button>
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
      <h2>Model planner</h2><div>
      <p className="soft">Say which AI tools you use and what each is good at. Niobium learns from your real “Works” verdicts and uses your order as the tie-breaker.</p>
      {profiles.length > 0 && (
        <div className="group">
          <AnimatePresence initial={false}>
            {profiles.map((p, i) => (
              <motion.div key={p.id} className="fold" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring.quick}>
                <div className="item">
                  <button type="button" className="grow" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
                    <b>{[p.name || "New tool", p.model].filter(Boolean).join(", ")}</b>
                    <small>{[p.sizes.length ? `${p.sizes.map((x, i) => (i ? SIZE[x].toLowerCase() : SIZE[x])).join(" and ")} tasks` : "Any size", p.types.length ? p.types.map(typeName).join(", ") : "any kind"].join(", ")}</small>
                  </button>
                  {i > 0 && <Button size="small" tone="quiet" onClick={() => save(profiles.map((x, j) => (j === i - 1 ? p : j === i ? profiles[i - 1] : x)))}>Move up</Button>}
                  <Switch label={`Use ${p.name}`} on={p.on} onChange={(on) => put(p.id, { on })} />
                </div>
                <Fold open={open === p.id}>
                  <div className="profile">
                    <input className="field" aria-label="Tool" placeholder="Tool, like Codex" value={p.name} onChange={(e) => put(p.id, { name: e.target.value })} />
                    <input className="field" aria-label="Model" placeholder="Model (optional)" value={p.model} onChange={(e) => put(p.id, { model: e.target.value })} />
                    <span>Good for tasks that are</span>
                    <div className="picks">{["S", "M", "L"].map((x) => <button key={x} type="button" className="pick" aria-pressed={p.sizes.includes(x)} onClick={() => put(p.id, { sizes: flip(p.sizes, x) })}>{SIZE[x]}</button>)}</div>
                    <span>and about</span>
                    <div className="picks">{TYPES.map((x) => <button key={x} type="button" className="pick" aria-pressed={p.types.includes(x)} onClick={() => put(p.id, { types: flip(p.types, x) })}>{typeName(x)}</button>)}</div>
                    <input className="field all" aria-label="Note" placeholder="A note to yourself, like “included in my plan until May”" value={p.note} onChange={(e) => put(p.id, { note: e.target.value })} />
                    <Button size="small" tone="quiet" className="red" onClick={() => save(profiles.filter((x) => x.id !== p.id))}>Remove this tool</Button>
                  </div>
                </Fold>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      <div className="picks under">
        {missing.map((m) => <Button key={m.name} size="small" icon={Plus} onClick={() => add(m)}>{m.name}</Button>)}
        <Button size="small" icon={Plus} onClick={() => add({ name: "", model: "", sizes: [], types: [], note: "", on: true })}>Something else</Button>
      </div></div>
    </section>
  );
}

function Project({ snap }: { snap: Snapshot }) {
  const [plan, setPlan] = useState<InstallPlan | null>(null);
  const [mode, setMode] = useState<"update" | "remove" | null>(null);
  const [keep, setKeep] = useState<string[]>([]);
  const [stop, setStop] = useState<ApiError | null>(null);
  const [del, setDel] = useState(false);
  const options: InstallOptions = { name: snap.name, about: snap.state.about, first_task: "", rules: [], claude: true, codex_antigravity: true, instructions: true, key_guard: false, private: false, removed: {} };
  const look = async (m: "update" | "remove", force = false) => {
    if (!force && mode === m) return setMode(null);
    setStop(null);
    setPlan(null);
    setMode(m);
    try {
      const p = await call<InstallPlan>(m === "remove" ? "uninstall_plan" : "install_plan", { path: snap.root, options });
      setPlan(p);
      setKeep(p.files.filter((f) => f.edited).map((f) => f.path));
    } catch (e) {
      setStop(asError(e));
    }
  };
  const run = async () => {
    if (!plan) return;
    try {
      if (mode === "remove") await call("uninstall", { path: snap.root, fingerprint: plan.fingerprint, keep });
      else await call("install", { path: snap.root, options, fingerprint: plan.fingerprint });
      toast(mode === "remove" ? "Removed. Your notes in niobium are still here." : "Up to date.");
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
      toast("This project has a history now.");
      await refresh();
    } catch (e) {
      complain(e);
    }
  };
  return (
    <section className="part pref">
      <h2>This project</h2><div>
      <div className="group">
        <div className="item"><span className="grow"><b>{snap.name}</b><small className="mono read">{snap.root}</small></span><Button size="small" onClick={() => void call("reveal", { path: snap.root }).catch(complain)}>Open folder</Button></div>
        {!snap.git.available && <div className="item"><span className="grow"><b>Start a history</b><small>Keeps every saved version, so that undo works. Uses Git on this computer.</small></span><Button size="small" onClick={() => void history()}>Start</Button></div>}
        <div className="fold">
          <div className="item"><span className="grow"><b>Agent instructions</b><small>The skill and the lines in AGENTS.md</small></span><Button size="small" aria-expanded={mode === "update"} onClick={() => void look("update")}>Repair or update</Button><Button size="small" aria-expanded={mode === "remove"} onClick={() => void look("remove")}>Remove</Button></div>
          <Fold open={!!mode}>
            <div className="profile one">
              {stop && <p className="slip bad">{stop.message}</p>}
              {plan && !plan.files.length && <p className="slip">{mode === "remove" ? "Nothing to remove." : "Everything is in place and up to date."}</p>}
              {plan?.files.map((f) => (
                <div key={f.path}>
                  <FileCard f={f} />
                  {f.edited && <label className="keep"><input type="checkbox" checked={keep.includes(f.path)} onChange={(e) => setKeep(e.target.checked ? [...keep, f.path] : keep.filter((k) => k !== f.path))} />You changed this text yourself. Keep it.</label>}
                </div>
              ))}
              {plan?.notes.map((n) => <p key={n} className="slip">{n}</p>)}
              {!!plan?.files.length && <div className="acts"><Button tone="accent" disabled={plan.files.length === keep.length && mode === "remove"} onClick={() => void run()}>{mode === "remove" ? `Remove from ${plural(plan.files.length - keep.length, "file")}` : `Update ${plural(plan.files.length, "file")}`}</Button><Button tone="quiet" onClick={() => setMode(null)}>Cancel</Button></div>}
            </div>
          </Fold>
        </div>
        <div className="item"><span className="grow"><b>Delete the project's notes</b><small>Removes everything Niobium knows about this project. Your code is never touched.</small></span><Button size="small" tone="quiet" className="red" onClick={() => setDel(true)}>Delete…</Button></div>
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
      toast(mine.length ? "The notes are deleted. A backup is on this computer, your code is unchanged, and your edited agent instructions were kept." : "The notes are deleted. A backup is on this computer, and your code is unchanged.");
    } catch (e) {
      complain(e);
      setBusy(false);
    }
  };
  return (
    <>
      <motion.div className="veil" onClick={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div ref={ref} role="alertdialog" aria-modal aria-label="Delete the project's notes" tabIndex={-1} className="alert glass" initial={{ opacity: 0, scale: 0.96, x: "-50%", y: "-50%" }} animate={{ opacity: 1, scale: 1, x: "-50%", y: "-50%" }} exit={{ opacity: 0, scale: 0.96, x: "-50%", y: "-50%", transition: { duration: 0.14 } }} transition={spring.open}>
        <h2>Delete all notes of “{snap.name}”?</h2>
        <p className="soft">This removes {plural(snap.entries.length, "note")}, your red lines and the agent instructions. A backup stays on this computer. {snap.git.available && "Older versions remain in the project's history."}</p>
        <label>Type “{snap.name}” to confirm<input data-autofocus className="field" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <div className="acts"><Button size="big" onClick={close}>Cancel</Button><Button size="big" tone="bad" disabled={busy || text.trim() !== snap.name.trim()} onClick={() => void run()}>Delete the notes</Button></div>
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
      <h2>Recently removed</h2><div>
      <div className="group">
        {list.slice(0, 20).map((r) => (
          <div key={r.key} className="item">
            <span className="grow"><b>{r.title}</b><small>{ago(r.at)}</small></span>
            <Button size="small" onClick={() => void call("restore_removed", { path: snap.root, key: r.key }).then(async () => (toast("It's back.", "ok"), await refresh(), load()), complain)}>Bring back</Button>
          </div>
        ))}
      </div></div>
    </section>
  );
}
