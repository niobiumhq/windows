import { LayoutGroup, motion, MotionConfig } from "motion/react";
import { ChevronsUpDown, Clock, FileText, History, House, Library, ListTodo, Search, Settings2, Share, SquarePen, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { call } from "./lib/api";
import { radius, spring } from "./lib/motion";
import { fromCore, msg, resolve, setLang, t } from "./lib/i18n";
import { complain, go, openProject, type Screen, set, start, useStore, watch, get, getNewest } from "./lib/store";
import { inHistory, waiting } from "./lib/text";
import type { Snapshot } from "./lib/types";
import { Composer, Confirm, Finder, Island } from "./parts/Overlays";
import { Button, Menu, Reading } from "./parts/ui";
import { CheckIn } from "./screens/CheckIn";
import { Detail } from "./screens/Detail";
import { Files } from "./screens/Files";
import { Home } from "./screens/Home";
import { Memory } from "./screens/Memory";
import { Roadmap } from "./screens/Roadmap";
import { Settings, useAppearance } from "./screens/Settings";
import { ProjectIcon } from "./parts/ProjectIcon";
import { pickProject, Setup, Welcome } from "./screens/Setup";
import { Share as ShareScreen } from "./screens/Share";
import { Timeline } from "./screens/Timeline";
import { Travel } from "./screens/Travel";

const NAV: { id: Screen; label: string; icon: LucideIcon }[] = [
  { id: "home", label: msg("Home"), icon: House },
  { id: "roadmap", label: msg("Plan"), icon: ListTodo },
  { id: "timeline", label: msg("History"), icon: Clock },
  { id: "memory", label: msg("Memory"), icon: Library },
  { id: "files", label: msg("Files"), icon: FileText },
  { id: "share", label: msg("Share"), icon: Share },
];

export function App() {
  const reduced = useAppearance();
  const { boot, setup, snap, fatal } = useStore((s) => s);
  const [started, setStarted] = useState(false);
  const lang = useStore((s) => resolve(s.settings.language));
  setLang(lang); // Before anything below draws a word.
  useEffect(() => {
    void start().finally(() => setStarted(true));
    return watch();
  }, []);
  useEffect(() => {
    // A project that is closed takes its past with it.
    if (!snap) set({ travel: null });
  }, [!snap]);
  // The desktop window is hidden until the first screen exists. A hidden window
  // draws no frames, so this must not wait for one.
  useEffect(() => {
    if (started) void call("ready", { ms: Math.round(performance.now()) }).catch(() => {});
  }, [started]);
  return (
    <MotionConfig key={lang} reducedMotion={reduced ? "always" : "never"} transition={spring.move}>
      {fatal ? (
        <main className="alone center">
          <div className="flow">
            <h1 className="title">{t("Niobium can't start")}</h1>
            <p className="lead">{fromCore(fatal.message)}</p>
            <div className="acts"><Button size="big" tone="accent" onClick={() => (set({ fatal: null }), void start())}>{t("Try again")}</Button></div>
          </div>
        </main>
      ) : !boot || !started ? <Reading>{t("Opening your project")}</Reading> : setup ? (
        <Setup key={setup} path={setup} />
      ) : snap ? (
        <Shell key={snap.root} snap={snap} />
      ) : (
        <Welcome />
      )}
      <Island />
    </MotionConfig>
  );
}

function Shell({ snap }: { snap: Snapshot }) {
  const screen = useStore((s) => s.screen);
  const detail = useStore((s) => !!s.detail || !!s.travel || s.checkin);
  const modal = useStore((s) => !!s.detail || s.palette || s.thought || !!s.travel || s.checkin);
  const crossed = useStore((s) => !!s.audit?.crossings.length || !!s.audit?.leaks.length) || snap.guards.length > 0;
  const todo = snap.entries.filter((e) => waiting(e) || (e.kind === "decision" && e.status === "open")).length;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest("input:not([type=range],[type=checkbox]),textarea");
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        set({ palette: true, thought: false });
      } else if (mod && e.key === ",") go("settings");
      else if (mod && NAV[+e.key - 1]) {
        e.preventDefault();
        go(NAV[+e.key - 1].id);
      } else if (e.key === "n" && !mod && !e.altKey && !typing && !document.querySelector("[aria-modal]")) {
        e.preventDefault();
        set({ thought: true });
      } else if (e.key === "t" && !mod && !e.altKey && !typing && !document.querySelector("[aria-modal]")) {
        e.preventDefault();
        set({ travel: {} });
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  useEffect(() => {
    const back = () => {
      const { sync, settings } = get();
      if (settings.autoSync && snap.git.upstream && Date.now() - (sync.at ?? 0) > 300_000) void getNewest(snap.root);
    };
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, [snap.root, snap.git.upstream]);

  return (
    <LayoutGroup>
      <div className="app" inert={modal} data-behind={detail || undefined}>
        <div className="aura" data-mood={crossed ? "red" : todo ? undefined : "calm"} aria-hidden />
        <div className="rail">
          <Projects snap={snap} />
          <nav aria-label={t("Main")}>
            {NAV.map(({ id, label, icon }) => (
              <Place key={id} label={t(label)} icon={icon} on={screen === id} onClick={() => go(id)}>
                {id === "home" && todo > 0 && <motion.b key={todo} className="count" initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={spring.pop} aria-hidden>{todo}</motion.b>}
              </Place>
            ))}
          </nav>
          <span className="grow" />
          <nav aria-label={t("Tools")}>
            <Place label={t("Find")} icon={Search} keys="Ctrl K" onClick={() => set({ palette: true })} />
            <Place label={t("Write a thought")} icon={SquarePen} keys="N" onClick={() => set({ thought: true })} />
            {snap.entries.some(inHistory) && <Place label={t("Go back in time")} icon={History} keys="T" onClick={() => set({ travel: {} })} />}
            <Place label={t("Settings")} icon={Settings2} on={screen === "settings"} onClick={() => go("settings")} />
          </nav>
        </div>
        <main>
          <motion.div key={screen} className="screen" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring.quick}>
            {screen === "home" && <Home snap={snap} />}
            {screen === "timeline" && <Timeline snap={snap} />}
            {screen === "roadmap" && <Roadmap snap={snap} />}
            {screen === "memory" && <Memory snap={snap} />}
            {screen === "files" && <Files snap={snap} />}
            {screen === "share" && <ShareScreen snap={snap} />}
            {screen === "settings" && <Settings snap={snap} />}
          </motion.div>
        </main>
      </div>
      <Travel snap={snap} />
      <CheckIn snap={snap} />
      <Detail />
      <Finder snap={snap} />
      <Composer />
      <Confirm />
    </LayoutGroup>
  );
}

function Place({ label, icon: Icon, on, keys, onClick, children }: { label: string; icon: LucideIcon; on?: boolean; keys?: string; onClick: () => void; children?: React.ReactNode }) {
  return (
    <button type="button" className="place" aria-label={label} title={keys ? `${label} (${keys.replace(" ", "+")})` : label} aria-current={on ? "page" : undefined} onClick={onClick}>
      {on && <motion.i className="thumb" layoutId="place" transition={spring.quick} style={{ borderRadius: radius[2] }} />}
      <Icon size={16} strokeWidth={1.75} aria-hidden />
      <span className="grow clip">{label}</span>
      {keys && <kbd aria-hidden>{keys}</kbd>}
      {children}
    </button>
  );
}

function Projects({ snap }: { snap: Snapshot }) {
  const known = useStore((s) => s.boot?.projects ?? []);
  const others = known.filter((p) => p.exists && p.root !== snap.root).slice(0, 6);
  return (
    <Menu
      className="project"
      label={t("Projects")}
      style={{ left: 0, top: 48, width: 240, transformOrigin: "24px -8px" }}
      button={(p) => (
        <button type="button" title={snap.name} {...p}>
          <ProjectIcon root={snap.root} name={snap.name} />
          <b className="clip grow">{snap.name}</b>
          <ChevronsUpDown size={16} strokeWidth={1.75} aria-hidden />
        </button>
      )}
    >
      {others.map((p) => <button key={p.root} type="button" onClick={() => void openProject(p.root).catch(complain)}><span className="clip">{p.name}</span></button>)}
      {others.length > 0 && <hr />}
      <button type="button" onClick={() => void pickProject()}>{t("Open a project…")}</button>
      <button type="button" onClick={() => set({ snap: null, screen: "home" })}>{t("All projects")}</button>
    </Menu>
  );
}
