export type Kind = "change" | "task" | "decision" | "attempt" | "note";
export type Section = { title: string; body: string };
export type Finding = { label: string; line: number; masked: string };
export type Entry = {
  kind: Kind;
  id: string;
  title: string;
  status: string;
  claimed: boolean;
  created: string;
  agent: string;
  size: "" | "S" | "M" | "L";
  type: string;
  task: string;
  order: number;
  proof: string[];
  files: string[];
  fields: Record<string, string>;
  sections: Section[];
  path: string;
  problem?: string;
  secrets?: Finding[];
};
export type Rule = { text: string; paths: string[] };
export type Guard = { path: string; what: "rules" | "instructions"; before: string; after: string };
export type GitStatus = { available: boolean; has_commits: boolean; unsaved: string[]; busy: string | null; notes_private: boolean; branch?: string | null; ahead?: number; upstream?: boolean; remote?: boolean };
export type Snapshot = {
  root: string;
  name: string;
  revision: string;
  tracked: boolean;
  approved: boolean;
  state: { project: string; about: string; updated: string; agent: string; next: string; sections: Section[] };
  rules: Rule[];
  guards: Guard[];
  entries: Entry[];
  git: GitStatus;
  commits: Record<string, number>;
  /** Answers that had been undone and were just put back. */
  restored?: number;
};
export type Audit = {
  missing: { hash: string; title: string; time: number; author: string; files: string[] }[];
  crossings: { key: string; rule: string; title: string; hash: string; time: number; id: string | null; files: string[] }[];
  leaks: { key: string; file: string; label: string; masked: string; title: string }[];
  stale: { id: string; by: string[]; files: string[] }[];
};
export type Receipt = { token: string; id?: string };
export type ApiError = { code: string; message: string; details?: string[] };
export type UndoPlan = {
  possible: boolean;
  already_undone: boolean;
  files: { path: string; effect: "back" | "gone" | "returns" }[];
  blocked?: ApiError;
  commits: number;
};
export type LineView = { text: string; kept: boolean; removable: boolean };
export type FilePlan = {
  path: string;
  group: "project" | "skill" | "instructions" | "guard";
  action: "create" | "add" | "update" | "remove-lines" | "delete";
  why: string;
  lines: LineView[];
  edited: boolean;
};
export type InstallPlan = {
  files: FilePlan[];
  notes: string[];
  remote: string | null;
  has_git: boolean;
  git_program: boolean;
  guard_available: boolean;
  fingerprint: string;
};
export type InstallOptions = {
  name: string;
  about: string;
  first_task: string;
  rules: string[];
  claude: boolean;
  codex: boolean;
  antigravity: boolean;
  cursor?: boolean;
  copilot?: boolean;
  gemini?: boolean;
  instructions: boolean;
  key_guard: boolean;
  private: boolean;
  removed: Record<string, number[]>;
};
export type Inspect = {
  root: string;
  name: string;
  tracked: boolean;
  approved: boolean;
  has_git: boolean;
  git: GitStatus;
  git_program: boolean;
  about: string;
  detected_tools?: string[];
  /** Tools found on this computer, app and command line counted as one. */
  installed_tools?: { id: string; app: boolean; cli: boolean }[];
};
export type Review = { rules: string; instructions: [string, string][]; entries: number };
export type FileStory = {
  file: string;
  changes: string[];
  decisions: string[];
  attempts: string[];
  rules: string[];
  unknown: number;
  first: { title: string; time: number } | null;
};
export type Beat = { id: string; kind: Kind; title: string; status: string; size: string; type: string; agent: string; at: string; task: string };
export type Profile = { id: string; name: string; model: string; sizes: string[]; types: string[]; note: string; on: boolean };
export type Settings = {
  theme: "system" | "light" | "dark";
  motion: "system" | "full" | "reduced";
  profiles: Profile[];
  quick: boolean;
  pruneDays: number;
  notify: boolean;
  launchTool: string;
  /** "auto" or a percentage. Only the Windows app can draw itself larger. */
  scale: string;
  minimizeToTray: boolean;
  autoSync: boolean;
  /** Unset or "system" follows Windows. */
  language?: string;
};
export type Known = { root: string; name: string; opened: string; exists: boolean };
export type Boot = { projects: Known[]; settings: Partial<Settings>; version: string; os: string };
