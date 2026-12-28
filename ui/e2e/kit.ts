import { type Page, expect, test as base } from "@playwright/test";
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const exe = process.platform === "win32" ? ".exe" : "";
const bridge = [join(root, `target/release/niobium-bridge${exe}`), join(root, `target/debug/niobium-bridge${exe}`)].find(existsSync)!;

/** Home, in every language the app speaks. */
const GREETING = /Where did we leave off\?|Na czym skończyliśmy\?|Wo waren wir stehen geblieben\?|¿Por dónde íbamos\?/;

export class Lab {
  dir = mkdtempSync(join(tmpdir(), "niobium-e2e-"));
  url = "";
  proc!: ChildProcess;
  constructor(public page: Page) {}
  async up() {
    const free = () => new Promise<number>((ok) => {
      const s = createServer();
      s.listen(0, "127.0.0.1", () => {
        const p = (s.address() as { port: number }).port;
        s.close(() => ok(p));
      });
    });
    // Browsers refuse a few ports, and the system sometimes hands one out.
    const refused = [1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080];
    let port = await free();
    while (refused.includes(port)) port = await free();
    this.url = `http://127.0.0.1:${port}`;
    this.proc = spawn(bridge, [join(root, "ui/dist"), join(this.dir, "data"), String(port)], { stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, NIOBIUM_PICK: join(this.dir, "project") } });
    await new Promise((ok) => this.proc.stdout!.once("data", ok));
  }
  down() {
    this.proc.kill();
    rmSync(this.dir, { recursive: true, force: true, maxRetries: 5 });
  }
  /** The project most tests use: a small garden app with a history. The bridge builds it. */
  get garden() {
    return join(this.dir, "data/fixtures/Bean Garden");
  }
  async sample() {
    const data = join(this.dir, "data");
    const root = execFileSync(bridge, ["sample", data], { encoding: "utf8" }).trim();
    // Listed as the last opened project, so the app opens it by itself.
    writeFileSync(join(data, "projects.json"), JSON.stringify([{ root, name: "Bean Garden", opened: "" }]));
    await this.page.goto(this.url);
    await expect(this.page.getByRole("heading", { name: GREETING })).toBeVisible();
    // Keys are listened for just after the first picture. No person is that fast, but a test is.
    await this.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done)))));
  }
  write(file: string, text: string, at = this.garden) {
    mkdirSync(dirname(join(at, file)), { recursive: true });
    writeFileSync(join(at, file), text);
  }
  read(file: string, at = this.garden) {
    return readFileSync(join(at, file), "utf8");
  }
  list(folder: string, at = this.garden) {
    return existsSync(join(at, folder)) ? readdirSync(join(at, folder)) : [];
  }
  /** The real git program, the way an agent uses it. */
  git(args: string[], at = this.garden) {
    return execFileSync("git", ["-c", "user.name=Agent", "-c", "user.email=agent@example.com", ...args], { cwd: at, encoding: "utf8" }).trim();
  }
  go(name: string) {
    return this.page.getByRole("navigation", { name: name === "Settings" ? "Tools" : "Main" }).getByRole("button", { name }).click();
  }
  toast(text: string | RegExp) {
    return expect(this.page.getByRole("status").getByText(text)).toBeVisible();
  }
}

export const test = base.extend<{ lab: Lab }>({
  lab: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && !m.text().includes("400 (Bad Request)") && errors.push(m.text()));
    const lab = new Lab(page);
    await lab.up();
    await use(lab);
    lab.down();
    expect(errors, "the page must not log errors").toEqual([]);
  },
});
export { expect };
