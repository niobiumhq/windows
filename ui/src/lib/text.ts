import type { Entry, Snapshot } from "./types";
import { cap, locale, msg, t, tn } from "./i18n";

const AGENTS: Record<string, string> = {
  "claude-code": "Claude Code",
  claude: "Claude Code",
  codex: "Codex",
  "codex-cli": "Codex",
  antigravity: "Antigravity",
  gemini: "Gemini",
  "gemini-cli": "Gemini",
  cursor: "Cursor",
  copilot: "Copilot",
};
export const agentName = (a: string) => AGENTS[a.trim().toLowerCase()] ?? (a.trim() || t("An agent"));

export const SIZE: Record<string, string> = { S: msg("Small"), M: msg("Medium"), L: msg("Large") };
export const TYPES = ["ui", "logic", "data", "text", "setup", "research"];
const TYPE: Record<string, string> = { ui: msg("Look and feel"), logic: msg("Logic"), data: msg("Data"), text: msg("Text"), setup: msg("Setup"), research: msg("Research") };
export const typeName = (x: string) => (TYPE[x] ? t(TYPE[x]) : x ? x[0].toUpperCase() + x.slice(1) : "");

const parse = (s: string) => new Date(s.length === 16 ? s + ":00" : s);
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const daysAgo = (s: string, now = new Date()) => Math.round((midnight(now) - midnight(parse(s))) / 864e5);

export function ago(s: string, now = new Date()): string {
  const d = parse(s);
  if (Number.isNaN(d.getTime())) return "";
  const min = Math.round((now.getTime() - d.getTime()) / 6e4);
  if (min < 1) return t("just now");
  if (min < 60) return tn(min, "{n} minute ago", "{n} minutes ago");
  const days = daysAgo(s, now);
  if (days <= 0) return tn(Math.max(1, Math.round(min / 60)), "{n} hour ago", "{n} hours ago");
  if (days === 1) return t("yesterday");
  if (days < 7) return tn(days, "{n} day ago", "{n} days ago");
  return d.toLocaleDateString(locale(), { month: "short", day: "numeric", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

export function dayName(s: string, now = new Date()): string {
  const days = daysAgo(s, now);
  if (days <= 0) return t("Today");
  if (days === 1) return t("Yesterday");
  const d = parse(s);
  if (days < 7) return cap(d.toLocaleDateString(locale(), { weekday: "long" }));
  return d.toLocaleDateString(locale(), { month: "long", day: "numeric", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

/** The first name that has something to say wins, not the first section. */
const find = (e: Entry, names: string[]) => {
  for (const n of names) {
    const s = e.sections.find((x) => x.title.toLowerCase() === n && x.body);
    if (s) return s.body;
  }
  return "";
};
export const part = {
  what: (e: Entry) => find(e, ["what changed", "what was tried", "what", ""]),
  check: (e: Entry) => find(e, ["how to check", "how to test", "check it", "steps to check"]),
  why: (e: Entry) => find(e, ["why", "why it matters"]),
  plain: (e: Entry) => find(e, ["in plain words", "plain words", "explain me", "in simple words", "for humans"]),
  failed: (e: Entry) => find(e, ["why it failed"]),
  instead: (e: Entry) => find(e, ["try instead"]),
  done: (e: Entry) => find(e, ["done when", ""]),
  wrong: (e: Entry) => find(e, ["what went wrong"]),
  advice: (e: Entry) => find(e, ["recommendation"]),
  chosen: (e: Entry) => find(e, ["why this one"]),
};

/** "1. Do this\n   more" becomes one string per step. */
export function steps(text: string): string[] {
  const out: string[] = [];
  for (const l of text.split("\n")) {
    const m = l.match(/^\s{0,3}(?:\d+[.)]|[-*])\s+(?:\[[ xX]\]\s+)?(.*)$/);
    if (m) out.push(m[1]);
    else if (l.trim() && out.length) out[out.length - 1] += " " + l.trim();
    else if (l.trim()) out.push(l.trim());
  }
  return out;
}

export type Option = { name: string; good: string[]; bad: string[]; text: string };
export function options(e: Entry): Option[] {
  const body = find(e, ["options", "choices"]);
  if (!body) return [];
  const blocks = body.split(/^###\s+/m);
  if (blocks.length < 2) return steps(body).map((s) => ({ name: s.split(/[:.–]/)[0].trim(), text: s, good: [], bad: [] }));
  return blocks
    .slice(1)
    .map((b) => {
      const [name, ...rest] = b.split("\n");
      const o: Option = { name: name.trim(), good: [], bad: [], text: "" };
      const other: string[] = [];
      for (const l of rest) {
        const g = l.match(/^\s*(?:[-*]\s*)?(?:good|pro|pros|\+)\s*:?\s+(.*)$/i);
        const n = l.match(/^\s*(?:[-*]\s*)?(?:bad|con|cons|−)\s*:?\s+(.*)$/i);
        if (g) o.good.push(g[1]);
        else if (n) o.bad.push(n[1]);
        else other.push(l);
      }
      o.text = other.join("\n").trim();
      return o;
    });
}

/** Waiting for this human: unchecked, or "confirmed" by someone who isn't them. */
export const waiting = (e: Entry) => e.kind === "change" && (e.status === "needs-check" || (e.status === "works" && e.claimed));

const byPlan = (a: Entry, b: Entry) => a.order - b.order || a.created.localeCompare(b.created) || a.id.localeCompare(b.id);
export function plan(s: Snapshot) {
  const t = s.entries.filter((e) => e.kind === "task");
  return {
    doing: t.filter((e) => e.status === "doing").sort(byPlan),
    check: t.filter((e) => e.status === "needs-check").sort(byPlan),
    todo: t.filter((e) => e.status === "todo").sort(byPlan),
    done: t.filter((e) => e.status === "done"),
  };
}

/** Same rule as the core: sent-back work first, then the task named in STATE.md. */
export function nextTask(s: Snapshot): Entry | undefined {
  const { todo } = plan(s);
  if (todo[0] && part.wrong(todo[0])) return todo[0];
  return todo.find((t) => t.id === s.state.next) ?? todo[0];
}

export const STATUS: Record<string, string> = {
  "needs-check": msg("Needs check"),
  works: msg("Works"),
  failed: msg("Didn't work"),
  undone: msg("Undone"),
  todo: msg("Planned"),
  doing: msg("In progress"),
  done: msg("Done"),
  open: msg("Needs your decision"),
  decided: msg("Decided"),
  replaced: msg("Replaced"),
  new: msg("Not read yet"),
  seen: msg("Read"),
  handled: msg("Handled"),
};
export const statusText = (e: Entry) => (e.claimed ? t("Claimed, not confirmed by you") : STATUS[e.status] ? t(STATUS[e.status]) : e.status);
export const KIND: Record<string, string> = { change: msg("Change"), task: msg("Task"), decision: msg("Decision"), attempt: msg("Tried"), note: msg("Thought") };


/** Maps raw file paths to up to 3 calm plain-words area badges for Change pages. */
/** What has happened, as opposed to what is planned. */
export const inHistory = (e: Entry) => e.kind === "change" || e.kind === "decision" || e.kind === "attempt";

export function areaBadges(files: string[]): string[] {
  const out: string[] = [];
  const add = (label: string) => {
    if (!out.includes(label) && out.length < 3) out.push(label);
  };
  for (const raw of files) {
    const f = raw.replace(/\\/g, "/").toLowerCase();
    if (f.endsWith(".css") || f.includes("styles") || f.includes("theme") || f.includes("icon")) add(msg("Look & layout"));
    else if (f.includes("screens/") || f.includes("pages/") || f.includes("views/")) add(msg("Screens"));
    else if (f.includes("parts/") || f.includes("components/")) add(msg("Components"));
    else if (f.includes("test") || f.includes("spec")) add(msg("Tests"));
    else if (f.startsWith("app/") || f.includes("tauri")) add(msg("Desktop app"));
    else if (f.startsWith("core/") || f.includes("lib/") || f.includes("api")) add(msg("Core logic"));
    else if (f.startsWith("skill/") || f.includes("agents")) add(msg("Agent skill"));
    else if (f.startsWith("niobium/")) add(msg("Project memory"));
  }
  return out;
}

/** Whether a choice the human made has reached the app, as far as the notes say. */
export function builtText(e: Entry, entries: Entry[]) {
  if (e.kind !== "decision" || e.status !== "decided") return "";
  if (e.fields.built === "dropped") return t("Dropped");
  const made = entries.filter((c) => c.kind === "change" && c.fields.decision === e.id);
  if (made.some((c) => c.status === "works" && !c.claimed)) return t("Built and working");
  if (made.length || e.fields.built === "yes") return t("Built, not checked by you");
  return t("Waiting to be built");
}
