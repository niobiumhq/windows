import type { Entry, Profile } from "./types";
import { SIZE, typeName } from "./text";
import { t } from "./i18n";

/** Starting points without any ranking. The user says what each is good for. */
export const STARTERS: Omit<Profile, "id">[] = [
  { name: "Claude Code", model: "", sizes: ["M", "L"], types: [], note: "", on: true },
  { name: "Codex", model: "", sizes: ["S", "M"], types: [], note: "", on: true },
  { name: "Antigravity", model: "", sizes: ["S", "M"], types: ["ui"], note: "", on: true },
];

export type Suggestion = { profile: Profile; why: string; others: Profile[] };

function normAgent(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function recordFor(profile: Profile, entries: Entry[], taskType: string) {
  const key = normAgent(profile.name);
  if (!key) return { works: 0, failed: 0, typeWorks: 0, typeFailed: 0 };
  const tasksById = new Map(entries.filter((e) => e.kind === "task").map((t) => [t.id, t]));
  let works = 0;
  let failed = 0;
  let typeWorks = 0;
  let typeFailed = 0;
  for (const e of entries) {
    if (e.kind !== "change" || e.claimed) continue;
    if (e.status !== "works" && e.status !== "failed") continue;
    const a = normAgent(e.agent);
    if (!a || !(a.includes(key) || key.includes(a))) continue;
    const t = e.type || tasksById.get(e.task)?.type || "";
    const sameType = !!taskType && t === taskType;
    if (e.status === "works") {
      works++;
      if (sameType) typeWorks++;
    } else {
      failed++;
      if (sameType) typeFailed++;
    }
  }
  return { works, failed, typeWorks, typeFailed };
}

/**
 * Picks the best enabled profile combining the user's preferences with each
 * agent's real "Works" vs "Didn't work" track record in this project.
 * Manual order remains the tie-breaker.
 */
export function suggest(task: Pick<Entry, "size" | "type">, profiles: Profile[], entries: Entry[] = []): Suggestion | null {
  const on = profiles.filter((p) => p.on);
  if (!on.length) return null;
  const size = task.size || "M";
  const score = (p: Profile) => {
    const s = !p.sizes.length ? 1 : p.sizes.includes(size) ? 4 : 0;
    const t = !p.types.length || !task.type ? 1 : p.types.includes(task.type) ? 3 : 0;
    const base = s === 0 ? t * 0.1 : s + t;
    const rec = recordFor(p, entries, task.type);
    const total = rec.works + rec.failed;
    const typeTotal = rec.typeWorks + rec.typeFailed;
    // Small Bayesian-smoothed bonus from real verdicts so proven agents rise naturally.
    const overallBonus = total >= 2 ? ((rec.works + 1) / (total + 2) - 0.5) * 2.5 : 0;
    const typeBonus = typeTotal >= 1 ? ((rec.typeWorks + 0.5) / (typeTotal + 1) - 0.5) * 3.0 : 0;
    return base + overallBonus + typeBonus;
  };
  const best = on.reduce((a, b) => (score(b) > score(a) ? b : a));
  const rec = recordFor(best, entries, task.type);
  const sizeFits = best.sizes.includes(size);
  const typeFits = !!task.type && best.types.includes(task.type);
  const sizes = t(SIZE[size]).toLocaleLowerCase();
  const kind = typeName(task.type).toLowerCase();
  const baseWhy =
    sizeFits && typeFits
      ? t("You marked it as good for {size} tasks and for {kind}.", { size: sizes, kind })
      : sizeFits
        ? t("You marked it as good for {size} tasks.", { size: sizes })
        : typeFits
          ? t("You marked it as good for {kind}, though not for this size.", { kind })
          : t("None of your profiles is marked for {size} tasks, so this is the closest one.", { size: sizes });
  const learned =
    rec.typeWorks + rec.typeFailed >= 1
      ? ` ${t("Worked {works} of {all} times on {kind} here.", { works: rec.typeWorks, all: rec.typeWorks + rec.typeFailed, kind })}`
      : rec.works + rec.failed >= 2
        ? ` ${t("Worked {works} of {all} times here.", { works: rec.works, all: rec.works + rec.failed })}`
        : "";
  return { profile: best, why: `${baseWhy}${learned}`, others: on.filter((p) => p !== best) };
}
