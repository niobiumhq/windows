// Writes THIRD_PARTY.md: everything the Windows app contains, with its licence.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
const texts = new Map();
const rows = [];
const read = (dir, extra = []) => {
  const names = [...readdirSync(dir).filter((f) => /^(licen[cs]e|copying|notice|copyright)/i.test(f)), ...extra].filter((f) => existsSync(join(dir, f)) && !f.endsWith(".rs"));
  return names.flatMap((f) => {
    try {
      const t = readFileSync(join(dir, f), "utf8").replace(/\r/g, "").trim();
      const k = createHash("sha256").update(t.replace(/\s+/g, " ")).digest("hex").slice(0, 8);
      if (!texts.has(k)) texts.set(k, { t, who: [] });
      return [k];
    } catch {
      return [];
    }
  });
};
const add = (name, version, licence, dir, extra) => {
  const keys = [...new Set(read(dir, extra))];
  for (const k of keys) texts.get(k).who.push(name);
  rows.push([name, version, licence]);
};

const meta = JSON.parse(run("cargo", ["metadata", "--format-version", "1", "--filter-platform", "x86_64-pc-windows-msvc"]));
const used = new Set(run("cargo", ["tree", "-p", "niobium-context", "--target", "x86_64-pc-windows-msvc", "-e", "normal", "--prefix", "none", "--format", "{p}"]).split("\n").map((l) => l.split(" ").slice(0, 2).join(" ").replace(" v", " ")));
for (const p of meta.packages)
  if (p.source && used.has(`${p.name} ${p.version}`)) add(p.name, p.version, p.license ?? "see text", dirname(p.manifest_path), p.name === "libgit2-sys" ? ["libgit2/COPYING"] : []);

const seen = new Set();
const npm = (name, from) => {
  const at = [join(from, "node_modules", name), join(root, "ui/node_modules", name)].find((d) => existsSync(join(d, "package.json")));
  if (!at || seen.has(name)) return;
  seen.add(name);
  const p = JSON.parse(readFileSync(join(at, "package.json"), "utf8"));
  add(name, p.version, p.license, at);
  for (const d of Object.keys(p.dependencies ?? {})) npm(d, at);
};
for (const d of Object.keys(JSON.parse(readFileSync(join(root, "ui/package.json"), "utf8")).dependencies)) npm(d, join(root, "ui"));

add("lobe-icons (signs of the agents on the website)", "1.107.0", "MIT", join(root, "site/public"), ["lobe-icons-licence.txt"]);

rows.sort((a, b) => a[0].localeCompare(b[0]));
const fence = "````````";
writeFileSync(
  join(root, "THIRD_PARTY.md"),
  `# Software inside Niobium\n\nMade by \`scripts/third-party.mjs\`. libgit2 is used under the GNU GPL version 2 with its linking exception, which allows using it in programs under any licence. Inter is used under the SIL Open Font License.\n\n| Name | Version | Licence |\n|---|---|---|\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n\n# Licence texts\n\n${[...texts.values()].map((x) => `## ${x.who.join(", ")}\n\n${fence}\n${x.t}\n${fence}`).join("\n\n")}\n`,
);
console.log(`${rows.length} packages, ${texts.size} licence texts`);
