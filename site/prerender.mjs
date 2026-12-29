// Turns the built page into one finished HTML file per language, so the text is
// there before any script runs, for people, search engines and link previews.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const here = import.meta.dirname;
const base = process.env.SITE_BASE ?? "/windows/";
const origin = process.env.SITE_ORIGIN ?? "https://niobiumhq.github.io";
const { pages } = await import("./.ssr/server.js");
const shell = readFileSync(join(here, "dist/index.html"), "utf8");
const path = (lang) => (lang === "en" ? "" : `${lang}/`);
const url = (lang) => `${origin}${base}${path(lang)}`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// The first visit goes to the visitor's own language. A choice made on the page wins.
const choose = `<script>
      (() => {
        const known = ${JSON.stringify(pages.map((p) => p.lang))};
        let want;
        try { want = localStorage.getItem("lang"); } catch {}
        want ??= navigator.languages.map((l) => l.toLowerCase().split("-")[0]).find((l) => known.includes(l));
        if (want && want !== "en" && known.includes(want)) location.replace(${JSON.stringify(base)} + want + "/" + location.hash);
      })();
    </script>`;

for (const { lang, title, description, html } of pages) {
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${url(lang)}" />`,
    ...pages.map((p) => `<link rel="alternate" hreflang="${p.lang}" href="${url(p.lang)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${url("en")}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${url(lang)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:image" content="${origin}${base}preview.png" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join("\n    ");
  const page = shell
    .replace('<html lang="en">', `<html lang="${lang}">`)
    .replace("<!--head-->", () => head)
    .replace("<!--choose-->", () => (lang === "en" ? choose : ""))
    .replace("<!--app-->", () => html);
  mkdirSync(join(here, "dist", path(lang)), { recursive: true });
  writeFileSync(join(here, "dist", path(lang), "index.html"), page);
}
// GitHub Pages would otherwise leave out files that start with an underscore.
writeFileSync(join(here, "dist/.nojekyll"), "");
rmSync(join(here, ".ssr"), { recursive: true, force: true });
console.log(`${pages.length} pages: ${pages.map((p) => url(p.lang)).join(" ")}`);
