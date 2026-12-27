import { describe, expect, it } from "vitest";
import tokens from "../styles/tokens.css?raw";

/** DESIGN.md is a contract. This is the part of it a computer can check. */
const styles = import.meta.glob<string>("../styles/*.css", { query: "?raw", import: "default", eager: true });
const code = import.meta.glob<string>(["../**/*.tsx"], { query: "?raw", import: "default", eager: true });
const plain = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");
/** Every rule that breaks the pattern, with its file, so the message says where to look. */
const found = (files: Record<string, string>, bad: (line: string) => boolean) => Object.entries(files).flatMap(([f, s]) => plain(s).split("\n").filter(bad).map((l) => `${f}: ${l.trim()}`));
const parts = Object.fromEntries(Object.entries(styles).filter(([f]) => !f.endsWith("tokens.css")));

describe("the design contract", () => {
  it("reads real files", () => {
    expect(Object.keys(parts).length).toBeGreaterThan(8);
    expect(Object.keys(code).length).toBeGreaterThan(12);
    expect(plain(Object.values(parts).join("")).length).toBeGreaterThan(20_000);
  });
  it("keeps every colour in tokens.css", () => {
    expect(found({ ...parts, ...code }, (l) => /#[0-9a-f]{3,8}\b(?!")|\b(rgba?|hsla?)\(|oklch\(\s*[\d.]/i.test(l))).toEqual([]);
  });
  it("stays on the 4 px grid, with 1 and 2 px for hairlines", () => {
    const off = (l: string) => !l.includes("@media") && [...l.matchAll(/(?<![\w.])(\d*\.?\d+)px/g)].some(([, n]) => +n % 4 !== 0 && +n !== 1 && +n !== 2);
    expect(found(parts, off)).toEqual([]);
  });
  it("takes text sizes and corners from the scales", () => {
    expect(found(parts, (l) => /font(-size)?:[^;]*\dpx/.test(l) || /border(-\w+)*-radius:[^;]*\b([3-9]|\d\d+)px/.test(l))).toEqual([]);
    expect(found(code, (l) => /fontSize|borderRadius: \d/.test(l))).toEqual([]);
  });
  it("uses only tokens that exist", () => {
    const all = Object.values(styles).join("") + Object.values(code).join("");
    const known = new Set([...all.matchAll(/["\s{(@](--[\w-]+)"?\s*(?:[:{]|\s{)/g)].map(([, n]) => n));
    expect([...new Set([...Object.values(styles).join("").matchAll(/var\((--[\w-]+)\)/g)].map(([, n]) => n))].filter((n) => !known.has(n))).toEqual([]);
  });
});

type Rgb = [number, number, number];
/** oklch to sRGB, by the CSS Color 4 matrices. */
function srgb([l, c, h]: number[]): Rgb {
  const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
  const [x, y, z] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
  return [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z].map((v) => {
    const u = Math.min(1, Math.max(0, v));
    return u <= 0.0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - 0.055;
  }) as Rgb;
}
/** APCA 0.1.9, the size of Lc. */
function apca(text: Rgb, back: Rgb) {
  const lum = (c: Rgb) => {
    const y = 0.2126729 * c[0] ** 2.4 + 0.7151522 * c[1] ** 2.4 + 0.072175 * c[2] ** 2.4;
    return y < 0.022 ? y + (0.022 - y) ** 1.414 : y;
  };
  const [t, b] = [lum(text), lum(back)];
  const s = b > t ? (b ** 0.56 - t ** 0.57) * 1.14 : (b ** 0.65 - t ** 0.62) * 1.14;
  return Math.abs(s) < 0.1 ? 0 : (Math.abs(s) - 0.027) * 100;
}

describe.each([["dark", ".night {"], ["light", ':root[data-theme="light"] {']])("contrast in the %s theme", (_, from) => {
  const block = tokens.slice(tokens.indexOf(from), tokens.indexOf("\n}", tokens.indexOf(from)));
  // What a theme doesn't say again, it takes from the dark one.
  const color = (n: string) => srgb(new RegExp(`--${n}: oklch\\(([\\d. ]+)\\)`).exec(block + tokens)![1].split(" ").map(Number));
  const least = (text: string[], back: string[], lc: number) => text.flatMap((t) => back.map((b) => [`${t} on ${b}`, Math.round(apca(color(t), color(b)))] as const)).filter(([, v]) => v < lc);
  it("is easy to read", () => {
    expect(least(["ink"], ["bg", "level-1", "level-2"], 90)).toEqual([]);
    expect(least(["ink-2"], ["bg", "level-1", "level-2"], 75)).toEqual([]);
    expect(least(["ink-3", "accent", "ok", "stale", "red"], ["bg", "level-1", "level-2"], 60)).toEqual([]);
    expect(least(["on-accent"], ["accent", "accent-hot"], 60)).toEqual([]);
    expect(least(["on-ok"], ["ok", "ok-hot"], 60)).toEqual([]);
    expect(least(["on-red"], ["red-fill"], 60)).toEqual([]);
  });
});
