import { APP } from "./lang/app";
import { SCREENS } from "./lang/screens";
import { CORE } from "./lang/core";

/**
 * The English text is the key, so the code still reads as the app does. A line
 * in a dictionary holds Polish, German and Spanish side by side. A list means
 * plural forms: Polish one, few, many; German and Spanish one, other.
 */
export type Forms = string | string[];
export type Dict = Record<string, [pl: Forms, de: Forms, es: Forms]>;

export const LANGS = ["en", "pl", "de", "es"] as const;
export type Lang = (typeof LANGS)[number];
/** Every language under its own name, so it can be found from any other. */
export const NAMES: Record<Lang, string> = { en: "English", pl: "Polski", de: "Deutsch", es: "Español" };

const ALL: Dict = { ...APP, ...SCREENS, ...CORE };

/** The language Windows shows its own menus in, or English. */
export function resolve(choice: string | undefined, system: readonly string[] = typeof navigator === "undefined" ? [] : navigator.languages): Lang {
  const known = (x: string) => LANGS.find((l) => l === x.toLowerCase().split("-")[0]);
  return (choice && known(choice)) || (system[0] && known(system[0])) || "en";
}

let now: Lang = "en";
export const lang = () => now;
export function setLang(l: Lang) {
  now = l;
  if (typeof document !== "undefined") document.documentElement.lang = l;
}

type Vars = Record<string, string | number>;
const fill = (s: string, v?: Vars) => (v ? s.replace(/\{(\w+)\}/g, (all, k) => (k in v ? String(v[k]) : all)) : s);
const forms = (key: string): Forms | undefined => (now === "en" ? undefined : ALL[key]?.[LANGS.indexOf(now) - 1]);

export function t(key: string, vars?: Vars): string {
  const f = forms(key);
  return fill(typeof f === "string" ? f : key, vars);
}

/** `many` is the dictionary key. {n} is the number. */
export function tn(n: number, one: string, many: string, vars?: Vars): string {
  const f = forms(many);
  let s = n === 1 ? one : many;
  if (Array.isArray(f)) {
    const rule = new Intl.PluralRules(now).select(n);
    s = f.length === 3 ? f[rule === "one" ? 0 : rule === "few" ? 1 : 2] : f[rule === "one" ? 0 : 1];
  }
  return fill(s, { n, ...vars });
}

/** Marks a text that is translated later, where it is shown. */
export const msg = (s: string) => s;

/** A sentence with elements inside it, such as a bold name. */
export function parts<T>(key: string, vars: Record<string, T>): (string | T)[] {
  return t(key)
    .split(/\{(\w+)\}/)
    .map((x, i) => (i % 2 ? vars[x] : x))
    .filter((x) => x !== "");
}

/** “A” and “B”, or “A”, “B” and 3 more, as the core joins names. */
const list = (s: string) => s.replace(/ and (\d+) more$/, (_, n) => ` ${t("and {n} more", { n })}`).replace(/” and “/, () => `” ${t("and")} “`);

let patterns: [RegExp, string, string[]][] | null = null;
/** The core writes English sentences, some with a name or a number in them. */
export function fromCore(said: string): string {
  if (now === "en" || !said) return said;
  if (ALL[said]) return t(said);
  patterns ??= Object.keys(CORE)
    .filter((k) => /\{\w+\}/.test(k))
    .map((k) => {
      const names: string[] = [];
      const body = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{(\w+)\\\}/g, (_, n: string) => (names.push(n), "([\\s\\S]+?)"));
      return [new RegExp(`^${body}$`), k, names];
    });
  for (const [re, key, names] of patterns) {
    const m = said.match(re);
    // What was caught may itself be a sentence the core wrote.
    if (m) return t(key, Object.fromEntries(names.map((n, i) => [n, ALL[m[i + 1]] ? t(m[i + 1]) : n === "list" ? list(m[i + 1]) : m[i + 1]])));
  }
  return said;
}

export const locale = () => now;
export const cap = (s: string) => s.charAt(0).toLocaleUpperCase(now) + s.slice(1);
