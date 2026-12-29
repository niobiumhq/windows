// Puts the built site on the `gh-pages` branch, which GitHub Pages shows to everyone.
//   npm run publish-site            only says what would happen
//   npm run publish-site -- --yes   does it
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const dist = resolve(here, "dist");
const remote = process.env.SITE_REMOTE ?? "origin";
const branch = "refs/heads/gh-pages";
const temp = mkdtempSync(join(tmpdir(), "niobium-site-"));
const git = (...args) => execFileSync("git", ["-c", "core.autocrlf=false", ...args], { cwd: here, encoding: "utf8", env: { ...process.env, GIT_INDEX_FILE: join(temp, "index") } }).trim();

try {
  if (!existsSync(join(dist, "index.html")) || !existsSync(join(dist, "preview.png"))) throw new Error("Build the site first: npm run build");
  const from = git("rev-parse", "--short", "HEAD");
  // Its own list of files, so nothing of your work is touched or staged.
  git("--work-tree", dist, "add", "--all", "--force", dist);
  const tree = git("write-tree");
  const before = git("ls-remote", remote, branch).split("\t")[0];
  if (before) git("fetch", "--quiet", remote, branch);
  if (before && git("rev-parse", `${before}^{tree}`) === tree) console.log("The published site is already the same.");
  else if (!process.argv.includes("--yes")) console.log(`Would publish ${git("ls-files").split("\n").length} files from ${from} to the gh-pages branch of ${remote}. Add --yes to do it.`);
  else {
    const commit = git("commit-tree", tree, ...(before ? ["-p", before] : []), "-m", `Publish the website from ${from}`);
    // Without force: if someone published meanwhile, this stops instead of overwriting it.
    git("push", "--quiet", remote, `${commit}:${branch}`);
    console.log(`Published ${from}.`);
  }
} catch (e) {
  console.error(e.stderr || e.message);
  process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
