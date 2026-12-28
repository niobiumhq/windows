import { useSyncExternalStore } from "react";
import { fromCore, NAMES, resolve, setLang, t, tn } from "./i18n";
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
  detail: Detail | null;
  palette: boolean;
  thought: boolean;
  /** Flying through the project's past. */
  travel: { day?: string; film?: boolean } | null;
  /** Going through everything that waits, one step at a time. */
  checkin: boolean;
  sync: Sync;
  /** A question to answer before something is taken away. */
  ask: { title: string; text: string; yes: string; run: () => void } | null;
  toasts: Toast[];
  fatal: ApiError | null;
};

export const DEFAULTS: Settings = { theme: "system", motion: "system", profiles: [], quick: false, pruneDays: 14, notify: false, launchTool: "", scale: "auto", minimizeToTray: true };

/** The last check or pull against the server, so it is never silent. */
export type Sync = { at?: number; error?: string; busy?: boolean; checking?: boolean };

let state: State = {
  boot: null,
  settings: DEFAULTS,
  setup: null,
  snap: null,
  audit: null,
  away: [],
  screen: "home",
  memory: "decisions",
  detail: null,
  palette: false,
  thought: false,
  travel: null,
  checkin: false,
  sync: {},
  ask: null,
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
  toast(fromCore(x.message), "bad", { details: x.details });
}

// -------------------------------------------------------------------- project

export async function start() {
  try {
    const boot = await call<Boot>("boot");
    const settings = { ...DEFAULTS, ...boot.settings };
    set({ boot, settings });
    if (isDesktop) await call("shell_settings", { settings, words: shellWords(settings) }).catch(shellFailed);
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
  set({ setup: null, snap: r.snapshot, away: r.away, audit: null, screen: "home", detail: null, palette: false, checkin: false });
  putBack(r.snapshot);
  void refreshBoot();
  void refreshAudit();
  tellLanguage(path, false);
  if (state.settings.pruneDays > 0) {
    void call<number>("prune_done", { path, days: state.settings.pruneDays }).then((n) => {
      if (n <= 0) return;
      toast(tn(n, "Removed {n} finished task. You can bring it back in Settings.", "Removed {n} finished tasks. You can bring them back in Settings."), "plain");
      void refresh();
    }).catch(() => {});
  }
  set({ sync: {} });
  if (r.snapshot.git.upstream) void checkUpdates(path, true);
}

/** Read-only fetch to see if newer commits are waiting on the server. Never merges automatically. */
export async function checkUpdates(path: string, silent = false) {
  if (state.sync.busy || state.sync.checking) return;
  set({ sync: { ...state.sync, checking: true, error: silent ? state.sync.error : undefined } });
  try {
    const r = await call<{ behind: number }>("check_updates", { path });
    if (state.snap?.root !== path) return void set({ sync: {} });
    const prevBehind = state.snap?.git.behind ?? 0;
    set({ sync: { at: Date.now() } });
    if (r.behind !== prevBehind) await refresh();
  } catch (e) {
    if (state.snap?.root !== path) return void set({ sync: {} });
    if (silent) set({ sync: { at: state.sync.at } });
    else set({ sync: { at: state.sync.at, error: asError(e).message } });
  }
}

export async function getNewest(path: string) {
  if (state.sync.busy) return;
  set({ sync: { ...state.sync, busy: true, checking: false } });
  try {
    const r = await call<{ updated: boolean }>("get_newest", { path });
    // The person may have opened another project meanwhile.
    if (state.snap?.root !== path) return void set({ sync: {} });
    set({ sync: { at: Date.now() } });
    if (r.updated || (state.snap?.git.behind ?? 0) > 0) await refresh();
  } catch (e) {
    if (state.snap?.root !== path) return void set({ sync: {} });
    set({ sync: { at: state.sync.at, error: asError(e).message } });
  }
}

export async function refreshBoot() {
  const boot = await call<Boot>("boot");
  set({ boot });
}

let running: Promise<void> | null = null;
/** Says so when something had undone an answer and it was put back. */
function putBack(snap: Snapshot) {
  if (snap.restored) toast(t("Your answer was put back. Something had undone it."), "ok");
}

/** Reads the project again. Calls that arrive while one is running share it. */
export function refresh(): Promise<void> {
  running ??= (async () => {
    const path = state.snap?.root;
    if (!path) return;
    try {
      const snap = await call<Snapshot>("snapshot", { path });
      if (state.snap?.root === path) set({ snap });
      putBack(snap);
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
  if (isDesktop) void call("unwatch").catch(() => {});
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
        if (!isDesktop && state.settings.notify) {
          const after = state.snap?.entries.filter((e) => (e.kind === "change" && (e.status === "needs-check" || e.claimed)) || (e.kind === "decision" && e.status === "open")).length ?? 0;
          if (after > before && "Notification" in window && Notification.permission === "granted") {
            const diff = after - before;
            const body = tn(diff, "{n} new item is ready for your check in Niobium.", "{n} new items are ready for your check in Niobium.");
            new Notification(state.snap?.name ?? "Niobium", { body });
          }
        }
      }
    } catch {
      // Shown by the next real action.
    } finally {
      busy = false;
    }
  };
  let unlisten: (() => void) | null = null;
  let dead = false;
  if (isDesktop) {
    void import("@tauri-apps/api/event")
      .then(({ listen }) => listen("niobium:changed", () => void look()))
      .then((fn) => {
        if (dead) fn();
        else unlisten = fn;
      })
      .catch(() => {});
  }
  const timer = setInterval(look, isDesktop ? 5000 : 1500);
  document.addEventListener("visibilitychange", look);
  window.addEventListener("focus", look);
  return () => {
    dead = true;
    unlisten?.();
    clearInterval(timer);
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
              toast(t("Taken back."), "plain");
            } catch (e) {
              complain(e);
            }
          }
        : undefined;
      toast(done, "ok", { undo });
    }
    return receipt ?? { token: "" };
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
  if (isDesktop) call("shell_settings", { settings, words: shellWords(settings) }).catch(shellFailed);
  if ("language" in p && state.snap) tellLanguage(state.snap.root, true);
}

/** Agents write their notes in the language the person reads. */
function tellLanguage(path: string, chosen: boolean) {
  const name = NAMES[resolve(state.settings.language)];
  void call("set_language", { path, language: name, chosen }).catch(complain);
}

function shellWords(s: Settings) {
  const code = resolve(s.language);
  setLang(code);
  return { open: t("Open Niobium"), quit: t("Quit Niobium"), lang: code };
}

/** The switch goes back when Windows refuses the shortcut. */
function shellFailed(e: unknown) {
  complain(e);
  if (asError(e).code === "shortcut") saveSettings({ quick: false });
}

export const go = (screen: Screen) => set({ screen, detail: null, palette: false, checkin: false });
export const open = (id: string, from = "x", intent?: Detail["intent"]) => set({ detail: { id, from, intent }, palette: false });
export const entry = (s: Snapshot | null, id: string): Entry | undefined => s?.entries.find((e) => e.id === id);

/** Removing a choice or a failed idea changes what agents do, so those ask first. */
export function remove(e: Entry, done: string) {
  const run = () => void act("delete_entry", { id: e.id }, done);
  const lost = e.kind === "decision" && e.status !== "open" ? t("Agents will stop following this choice.") : e.kind === "attempt" ? t("Agents may try this failed idea again.") : "";
  if (lost) set({ ask: { title: t("Remove “{title}”?", { title: e.title }), text: `${lost} ${t("You can bring it back from Settings.")}`, yes: t("Remove"), run } });
  else run();
}
