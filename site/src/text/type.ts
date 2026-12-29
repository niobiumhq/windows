export const LANGS = ["en", "pl", "de", "es"] as const;
export type Lang = (typeof LANGS)[number];
export const NAMES: Record<Lang, string> = { en: "English", pl: "Polski", de: "Deutsch", es: "Español" };

type Check = { who: string; title: string; what: string; steps: string[] };

/** Everything the page says. A language that misses a line doesn't compile. */
export type Text = {
  title: string;
  description: string;
  skip: string;
  nav: { how: string; faq: string; source: string; language: string };
  /** `{agent}` and `{niobium}` stand where the marks go. */
  hero: { title: [string, string]; works: string; lead: string; get: string; note: string; try: string };
  desk: {
    label: string;
    check: string;
    decide: string;
    next: string;
    nothing: string;
    answered: string;
    works: string;
    fails: string;
    wrong: string;
    wrongHint: string;
    reasons: [string, string, string, string];
    send: string;
    back: string;
    sent: string;
    saved: string;
    caught: string;
    caughtHint: string;
    again: string;
    checks: [Check, Check];
    decision: { who: string; title: string; why: string; options: [Option, Option]; choose: string; chosen: string };
    task: { title: string; done: string; prompt: string; copy: string; copied: string };
    since: string;
    now: string;
    planned: string;
    picture: string;
  };
  handoff: {
    /** The line is set in three parts: before the agent, and after it. */
    before: string;
    after: string;
    any: string;
    steps: [Step, Step, Step];
    console: { label: string; lead: string; memory: string; out: string; in: string; you: string; reads: string; blank: string; knows: [string, string, string]; lost: [string, string, string]; note: string };
  };
  past: { title: string; lead: string; day: string; days: Day[]; undone: string };
  ask: { title: string; lead: string; items: Record<"away" | "why" | "tried" | "lines" | "undo", Step>; sample: string; open: string; close: string; toast: string; rule: string; crossed: string; failed: [string, string, string]; take: string; bring: string; taken: string };
  folder: { name: string; what: string; title: string; lead: string; online: string; files: [string, string][] };
  faq: { title: string; items: Step[] };
  end: { title: string; lead: string; facts: [string, string, string] };
  foot: { licence: string; others: string; install: string; free: string };
};
export type Step = { title: string; text: string };
export type Option = { name: string; good: string; bad: string };
export type Day = { n: number; month: string; weekday: string; title: string; text: string; who: string; picture: string };
