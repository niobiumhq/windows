import { useSyncExternalStore } from "react";
import { asError, call, isDesktop } from "./api";
import type { ApiError, Audit, Boot, Entry, Receipt, Settings, Snapshot } from "./types";

export type Screen = "home" | "timeline" | "roadmap" | "memory" | "files" | "share" | "settings";
export type Toast = { id: number; text: string; tone: "ok" | "bad" | "plain"; undo?: () => Promise<void>; details?: string[] };
/** `from` names the surface a detail grows out of, so it can shrink back. */
export type Detail = { id: string; from: string; intent?: "fails" };

export type State = {
  boot: Boot | null;
  settings: Settings;
  /** Folder currently being set up or reviewed. */
  setup: string | null;
  snap: Snapshot | null;
  audit: Audit | null;
  away: string[];
  screen: Screen;
  memory: "decisions" | "graveyard" | "rules" | "thoughts";
  share: "passport" | "film";
  detail: Detail | null;
  palette: boolean;
  thought: boolean;
  /** Flying through the project's past. */
  travel: boolean;
  toasts: Toast[];
  fatal: ApiError | null;
};

export const DEFAULTS: Settings = { theme: "system", motion: "system", profiles: [], quick: false, pruneDays: 14, notify: false, launchTool: "", minimizeToTray: true, autoSync: true };

let state: State = {
  boot: null,
  settings: DEFAULTS,
  setup: null,
  snap: null,
  audit: null,
  away: [],
  screen: "home",
  memory: "decisions",
  share: "passport",
  detail: null,
  palette: false,
  thought: false,
  travel: false,
  toasts: [],
  fatal: null,
};
const listeners = new Set<() => void>();

export const get = () => state;
export function set(p: Partial<State>) {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}
export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => pick(state),
  );
}

// ------------------------------------------------------------------- messages

let n = 0;
export function toast(text: string, tone: Toast["tone"] = "ok", more: Partial<Toast> = {}) {
  const id = ++n;
  set({ toasts: [...state.toasts.filter((t) => t.tone === "bad").slice(-1), { id, text, tone, ...more }] });
  setTimeout(() => dropToast(id), tone === "bad" ? 9000 : more.undo ? 7000 : 3500);
}
export const dropToast = (id: number) => set({ toasts: state.toasts.filter((t) => t.id !== id) });
export function complain(e: unknown) {
  const x = asError(e);
  toast(x.message, "bad", { details: x.details });
}

// -------------------------------------------------------------------- project

export async function start() {
  try {
    const boot = await call<Boot>("boot");
    const settings = { ...DEFAULTS, ...boot.settings };
    set({ boot, settings });
    if (isDesktop) await call("shell_settings", { settings }).catch(shellFailed);
    const last = boot.projects.find((p) => p.exists);
    // One broken project must not keep the app from starting.
    if (last) await openProject(last.root).catch(complain);
  } catch (e) {
    set({ fatal: asError(e) });
  }
}

export async function openProject(path: string) {
  const r = await call<{ snapshot: Snapshot; away: string[] }>("open", { path });
  if (!r.snapshot.tracked || !r.snapshot.approved) {
    set({ setup: path }); // The open project stays, for "Not now".
    return;
  }
  set({ setup: null, snap: r.snapshot, away: r.away, audit: null, screen: "home", detail: null, palette: false });
  void refreshBoot();
  void refreshAudit();
  if (state.settings.pruneDays > 0) {
    void call<number>("prune_done", { path, days: state.settings.pruneDays }).then((n) => {
      if (n > 0) void refresh();
    }).catch(() => {});
  }
  if (state.settings.autoSync && r.snapshot.git.available) {
    scheduleAutoSync(path);
  }
}

let syncTimer: ReturnType<typeof setTimeout> | undefined;
let syncInFlight = false;
function scheduleAutoSync(path: string, delay = 1200) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    if (syncInFlight || !state.settings.autoSync || state.snap?.root !== path) return;
    syncInFlight = true;
    void call("git_sync", { path })
      .then(() => refresh())
      .catch(() => {})
      .finally(() => {
        syncInFlight = false;
      });
  }, delay);
}

export async function refreshBoot() {
  const boot = await call<Boot>("boot");
  set({ boot });
}

let running: Promise<void> | null = null;
/** Reads the project again. Calls that arrive while one is running share it. */
export function refresh(): Promise<void> {
  running ??= (async () => {
    const path = state.snap?.root;
    if (!path) return;
    try {
      const snap = await call<Snapshot>("snapshot", { path });
      if (state.snap?.root === path) set({ snap });
    } catch (e) {
      if (asError(e).code === "gone") closeProject();
      complain(e);
    }
  })().finally(() => {
    running = null;
    void refreshAudit();
  });
  return running;
}

async function refreshAudit() {
  const path = state.snap?.root;
  if (!path) return;
  try {
    const audit = await call<Audit>("audit", { path });
    if (state.snap?.root === path) set({ audit });
  } catch {
    // The audit is a bonus. The next refresh tries again.
  }
}

export function closeProject() {
  set({ snap: null, audit: null, setup: null, detail: null, screen: "home" });
  void refreshBoot();
}

/** Notices what agents write while the app is open. */
export function watch() {
  let busy = false;
  const look = async () => {
    const s = state.snap;
    if (!s || busy || document.hidden) return;
    busy = true;
    try {
      const rev = await call<string>("revision", { path: s.root });
      if (state.snap?.root === s.root && rev !== state.snap.revision) {
        const before = state.snap.entries.filter((e) => (e.kind === "change" && (e.status === "needs-check" || e.claimed)) || (e.kind === "decision" && e.status === "open")).length;
        await refresh();
        const after = state.snap?.entries.filter((e) => (e.kind === "change" && (e.status === "needs-check" || e.claimed)) || (e.kind === "decision" && e.status === "open")).length ?? 0;
        if (after > before && state.settings.notify) {
          const diff = after - before;
          const body = diff === 1 ? "1 new item is ready for your check in Niobium." : `${diff} new items are ready for your check in Niobium.`;
          if (isDesktop) void call("notify", { title: state.snap?.name ?? "Niobium", body }).catch(() => {});
          else if ("Notification" in window && Notification.permission === "granted") new Notification(state.snap?.name ?? "Niobium", { body });
        }
      }
    } catch {
      // Shown by the next real action.
    } finally {
      busy = false;
    }
  };
  const t = setInterval(look, 1500);
  document.addEventListener("visibilitychange", look);
  window.addEventListener("focus", look);
  return () => {
    clearInterval(t);
    document.removeEventListener("visibilitychange", look);
    window.removeEventListener("focus", look);
  };
}

/** Runs an action on the open project, refreshes, and offers to take it back. */
export async function act(cmd: string, args: Record<string, unknown>, done?: string): Promise<Receipt | null> {
  const path = state.snap?.root;
  if (!path) return null;
  try {
    const r = await call<Receipt | true>(cmd, { path, ...args });
    await refresh();
    const receipt = r === true ? null : r;
    if (done) {
      const undo = receipt?.token
        ? async () => {
            try {
              await call("take_back", { token: receipt.token });
              await refresh();
              toast("Taken back.", "plain");
            } catch (e) {
              complain(e);
            }
          }
        : undefined;
      toast(done, "ok", { undo });
    }
    if (state.settings.autoSync && state.snap?.git.available) {
      scheduleAutoSync(path, 2500);
    }
    return receipt ?? { token: "", in_history: true };
  } catch (e) {
    complain(e);
    void refresh();
    return null;
  }
}

export function saveSettings(p: Partial<Settings>) {
  const settings = { ...state.settings, ...p };
  set({ settings });
  call("save_settings", { settings }).catch(complain);
  if (isDesktop) call("shell_settings", { settings }).catch(shellFailed);
}

/** The switch goes back when Windows refuses the shortcut. */
function shellFailed(e: unknown) {
  complain(e);
  if (asError(e).code === "shortcut") saveSettings({ quick: false });
}

export const go = (screen: Screen) => set({ screen, detail: null, palette: false });
export const open = (id: string, from = "x", intent?: Detail["intent"]) => set({ detail: { id, from, intent }, palette: false });
export const entry = (s: Snapshot | null, id: string): Entry | undefined => s?.entries.find((e) => e.id === id);
