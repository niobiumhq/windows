import { LayoutGroup, motion, MotionConfig } from "motion/react";
import { ChevronDown, Clock, FileText, House, Library, ListTodo, Search, Settings2, Share, SquarePen, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { call } from "./lib/api";
import { bendGlass } from "./lib/glass";
import { spring } from "./lib/motion";
import { complain, go, openProject, type Screen, set, start, useStore, watch } from "./lib/store";
import { waiting } from "./lib/text";
import type { Snapshot } from "./lib/types";
import { Composer, Finder, Island } from "./parts/Overlays";
import { IconButton, Menu } from "./parts/ui";
import { Detail } from "./screens/Detail";
import { Files } from "./screens/Files";
import { Home } from "./screens/Home";
import { Memory } from "./screens/Memory";
import { Roadmap } from "./screens/Roadmap";
import { Settings, useAppearance } from "./screens/Settings";
import { pickProject, Setup, Welcome } from "./screens/Setup";
import { Share as ShareScreen } from "./screens/Share";
import { Timeline } from "./screens/Timeline";
import { Travel } from "./screens/Travel";

const NAV: { id: Screen; label: string; icon: LucideIcon }[] = [
  { id: "home", label: "Home", icon: House },
  { id: "roadmap", label: "Plan", icon: ListTodo },
  { id: "timeline", label: "History", icon: Clock },
  { id: "memory", label: "Memory", icon: Library },
  { id: "files", label: "Files", icon: FileText },
  { id: "share", label: "Share", icon: Share },
];
const place = (s: Screen) => (s === "settings" ? NAV.length : NAV.findIndex((n) => n.id === s));

export function App() {
  const reduced = useAppearance();
  const { boot, setup, snap, fatal } = useStore((s) => s);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    void start().finally(() => setStarted(true));
    return watch();
  }, []);
  useEffect(bendGlass, []);
  useEffect(() => {
    // A project that is closed takes its past with it.
    if (!snap) set({ travel: false });
  }, [!snap]);
  // The desktop window is hidden until the first screen exists. A hidden window
  // draws no frames, so this must not wait for one.
  useEffect(() => {
    if (started) void call("ready", { ms: Math.round(performance.now()) }).catch(() => {});
  }, [started]);
  return (
    <MotionConfig reducedMotion={reduced ? "always" : "never"} transition={spring.move}>
      {fatal ? (
        <main className="alone"><div className="flow"><h1 className="title">Niobium can't start</h1><p className="lead">{fatal.message}</p></div></main>
      ) : !boot || !started ? null : setup ? (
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
  const detail = useStore((s) => !!s.detail || s.travel);
  const modal = useStore((s) => !!s.detail || s.palette || s.thought || s.travel);
  const todo = snap.entries.filter((e) => waiting(e) || (e.kind === "decision" && e.status === "open")).length;
  // A screen comes from the side where its name stands in the bar.
  const was = useRef(place(screen));
  const dir = Math.sign(place(screen) - was.current);
  useEffect(() => void (was.current = place(screen)), [screen]);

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
        set({ travel: true });
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  return (
    <LayoutGroup>
      <div className="app" inert={modal} data-behind={detail || undefined}>
        <main>
          <motion.div key={screen} className="screen" initial={{ opacity: 0, x: 36 * dir }} animate={{ opacity: 1, x: 0 }} transition={spring.move}>
            {screen === "home" && <Home snap={snap} />}
            {screen === "timeline" && <Timeline snap={snap} />}
            {screen === "roadmap" && <Roadmap snap={snap} />}
            {screen === "memory" && <Memory snap={snap} />}
            {screen === "files" && <Files snap={snap} />}
            {screen === "share" && <ShareScreen snap={snap} />}
            {screen === "settings" && <Settings snap={snap} />}
          </motion.div>
        </main>
        <div className="edge" aria-hidden />
        <Projects snap={snap} />
        <nav className="tabs glass" aria-label="Main">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-label={label} aria-current={screen === id ? "page" : undefined} onClick={() => go(id)}>
              {screen === id && <motion.i className="thumb" layoutId="tab" transition={spring.move} style={{ borderRadius: 99 }} />}
              <Icon size={21} strokeWidth={1.9} aria-hidden />
              <span>{label}</span>
              {id === "home" && todo > 0 && <motion.b key={todo} className="count" initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={spring.pop} aria-hidden>{todo}</motion.b>}
            </button>
          ))}
        </nav>
        <nav className="tools glass" aria-label="Tools">
          <IconButton label="Find" title="Find (Ctrl+K)" icon={Search} onClick={() => set({ palette: true })} />
          <IconButton label="Write a thought" title="Write a thought for the next agent (N)" icon={SquarePen} onClick={() => set({ thought: true })} />
          <IconButton label="Settings" title="Settings (Ctrl+,)" icon={Settings2} aria-current={screen === "settings" ? "page" : undefined} onClick={() => go("settings")} />
        </nav>
      </div>
      <Travel snap={snap} />
      <Detail />
      <Finder snap={snap} />
      <Composer />
    </LayoutGroup>
  );
}

function Projects({ snap }: { snap: Snapshot }) {
  const known = useStore((s) => s.boot?.projects ?? []);
  const others = known.filter((p) => p.exists && p.root !== snap.root).slice(0, 6);
  return (
    <Menu
      className="project glass"
      label="Projects"
      style={{ left: 0, top: 48, width: 240, transformOrigin: "40px -20px" }}
      button={(p) => (
        <button type="button" title={snap.name} {...p}>
          <b className="clip">{snap.name}</b>
          <ChevronDown size={15} strokeWidth={2.4} aria-hidden />
        </button>
      )}
    >
      {others.map((p) => <button key={p.root} type="button" onClick={() => void openProject(p.root).catch(complain)}><span className="clip">{p.name}</span></button>)}
      {others.length > 0 && <hr />}
      <button type="button" onClick={() => void pickProject()}>Open a project…</button>
      <button type="button" onClick={() => set({ snap: null, screen: "home" })}>All projects</button>
    </Menu>
  );
}
