import type { Entry, Profile } from "./types";
import { SIZE, typeName } from "./text";

/** Starting points without any ranking. The user says what each is good for. */
export const STARTERS: Omit<Profile, "id">[] = [
  { name: "Claude Code", model: "", sizes: ["M", "L"], types: [], note: "", on: true },
  { name: "Codex", model: "", sizes: ["S", "M"], types: [], note: "", on: true },
  { name: "Antigravity", model: "", sizes: ["S", "M"], types: ["ui"], note: "", on: true },
];

export type Suggestion = { profile: Profile; why: string; others: Profile[] };

/**
 * Picks the first profile, in the user's own order, that they marked as good
 * for this size and kind of work. No built-in opinion about models.
 */
export function suggest(task: Pick<Entry, "size" | "type">, profiles: Profile[]): Suggestion | null {
  const on = profiles.filter((p) => p.on);
  if (!on.length) return null;
  const size = task.size || "M";
  const score = (p: Profile) => {
    const s = !p.sizes.length ? 1 : p.sizes.includes(size) ? 4 : 0;
    const t = !p.types.length || !task.type ? 1 : p.types.includes(task.type) ? 3 : 0;
    return s === 0 ? t * 0.1 : s + t;
  };
  const best = on.reduce((a, b) => (score(b) > score(a) ? b : a));
  const sizeFits = best.sizes.includes(size);
  const typeFits = !!task.type && best.types.includes(task.type);
  const what = `${SIZE[size].toLowerCase()} tasks`;
  const kind = typeName(task.type).toLowerCase();
  const why =
    sizeFits && typeFits
      ? `You marked it as good for ${what} and for ${kind}.`
      : sizeFits
        ? `You marked it as good for ${what}.`
        : typeFits
          ? `You marked it as good for ${kind}, though not for this size.`
          : `None of your profiles is marked for ${what}, so this is the closest one.`;
  return { profile: best, why, others: on.filter((p) => p !== best) };
}
