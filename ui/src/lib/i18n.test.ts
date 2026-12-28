import { afterEach, describe, expect, it } from "vitest";
import { fromCore, resolve, setLang, t, tn } from "./i18n";
import { APP } from "./lang/app";
import { CORE } from "./lang/core";
import { SCREENS } from "./lang/screens";

const sources = import.meta.glob<string>(["../**/*.ts", "../**/*.tsx", "!../**/*.test.ts", "!./i18n.ts", "!./lang/*"], { query: "?raw", import: "default", eager: true });

/** Every text the interface passes to the translator, read from the code itself. */
const used = new Set<string>();
for (const code of Object.values(sources)) {
  const text = String.raw`"((?:[^"\\]|\\.)*)"`;
  for (const m of code.matchAll(new RegExp(String.raw`(?<![\w.])(?:t|tr|msg|parts(?:<\w+>)?)\(\s*${text}`, "g"))) used.add(JSON.parse(`"${m[1]}"`));
  // The plural key is the second text.
  for (const m of code.matchAll(new RegExp(String.raw`(?<![\w.])tn\([^"]*?${text},\s*${text}`, "g"))) used.add(JSON.parse(`"${m[2]}"`));
}

const all = { ...APP, ...SCREENS, ...CORE };
const names = (s: string) => [...new Set(s.match(/\{\w+\}/g))].sort().join();

afterEach(() => setLang("en"));

describe("languages", () => {
  it("has every text in Polish, German and Spanish", () => {
    expect(used.size).toBeGreaterThan(500);
    expect([...used].filter((k) => !all[k])).toEqual([]);
  });

  it("keeps the same blanks in every translation", () => {
    const wrong = Object.entries(all).filter(([key, three]) => three.some((forms) => !forms.length || [forms].flat().some((f) => !f || names(f) !== names(key))));
    expect(wrong.map(([k]) => k)).toEqual([]);
  });

  it("follows Windows unless the person chose", () => {
    expect(resolve(undefined, ["pl-PL", "en-US"])).toBe("pl");
    expect(resolve("system", ["de-AT"])).toBe("de");
    expect(resolve("es", ["pl-PL"])).toBe("es");
    expect(resolve(undefined, ["fr-FR"])).toBe("en");
  });

  it("counts the way each language does", () => {
    setLang("pl");
    expect([1, 2, 5, 22].map((n) => tn(n, "{n} step", "{n} steps"))).toEqual(["1 krok", "2 kroki", "5 kroków", "22 kroki"]);
    setLang("de");
    expect(tn(1, "{n} step", "{n} steps")).toBe("1 Schritt");
    setLang("en");
    expect(t("{at} of {of}", { at: 1, of: 2 })).toBe("1 of 2");
  });

  it("translates what the core says, names included", () => {
    setLang("pl");
    expect(fromCore("2 new changes: “A” and “B”.")).toBe("Nowe zmiany (2): “A” i “B”.");
    expect(fromCore("Couldn't open Codex. Check that it is installed on this computer.")).toContain("Codex");
    expect(fromCore("The project is in the middle of joining two versions. Ask your agent to finish that first.")).toContain("łączenie dwóch wersji");
    expect(fromCore("Something nobody translated.")).toBe("Something nobody translated.");
  });
});
