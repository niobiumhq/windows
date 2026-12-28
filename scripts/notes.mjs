// Prints the changelog section of one version.
import { readFileSync } from "node:fs";
const v = process.argv[2];
const part = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8").split(/^## /m).find((s) => s.startsWith(v));
if (!part) throw new Error(`CHANGELOG.md has no section for ${v}`);
console.log(part.split("\n").slice(1).join("\n").trim());
