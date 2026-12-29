import { chromium, expect, type Page, test } from "@playwright/test";
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { layoutProblems } from "../e2e/layout";

/**
 * The real Windows app, used the way a person uses it. It gets its own data
 * folders, so the person's projects and settings are not touched. WebView2 lets
 * the test in through a debugging port that only this run opens.
 */
const PORT = 9333;
const root = resolve(import.meta.dirname, "../..");
const bridge = join(root, "target/release/niobium-bridge.exe");
const exe = process.env.NIOBIUM_APP ?? join(root, "target/release/niobium-context.exe");
const errors: string[] = [];
let app: ChildProcess;
let page: Page;
let project = "";

const list = (folder: string) => (existsSync(join(project, folder)) ? readdirSync(join(project, folder)) : []);
// Empty until the app has written it, so that a test can wait for it.
const read = (file: string) => (existsSync(join(project, file)) ? readFileSync(join(project, file), "utf8") : "");
const places = () => page.locator("nav .place");

test.beforeAll(async () => {
  const data = mkdtempSync(join(tmpdir(), "niobium-app-"));
  // The sample is made in the data folder the app reads, with the person's approval.
  project = execFileSync(bridge, ["sample", data], { encoding: "utf8" }).trim();
  writeFileSync(join(data, "projects.json"), JSON.stringify([{ root: project, name: "Bean Garden", opened: "" }]));
  // English, whatever language this computer speaks.
  writeFileSync(join(data, "settings.json"), JSON.stringify({ language: "en" }));
  app = spawn(exe, [], { env: { ...process.env, NIOBIUM_DATA: data, WEBVIEW2_USER_DATA_FOLDER: mkdtempSync(join(tmpdir(), "niobium-web-")), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` } });
  let browser;
  await expect(async () => (browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`))).toPass({ timeout: 60_000 });
  await expect.poll(() => browser!.contexts()[0]?.pages().length).toBeGreaterThan(0);
  page = browser!.contexts()[0].pages()[0];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await expect(page.getByRole("heading", { name: "Where did we leave off?" })).toBeVisible({ timeout: 30_000 });
});

test.afterAll(() => {
  app?.kill();
});

test.afterEach(() => {
  expect(errors.splice(0), "the app must not log errors").toEqual([]);
});

test("every screen opens and nothing is out of place", async () => {
  const found: string[] = [];
  const count = await places().count();
  expect(count).toBeGreaterThan(6);
  for (let i = 0; i < count; i++) {
    const label = (await places().nth(i).getAttribute("aria-label"))!;
    await places().nth(i).click();
    for (const p of await layoutProblems(page)) found.push(`${label}: ${p}`);
    await page.screenshot({ path: `test-results/app-${i}.png` });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  expect(found).toEqual([]);
});

test("a check answered in the app is written to the project", async () => {
  await places().first().click();
  const check = page.getByRole("region", { name: "Check", exact: true });
  await expect(check.getByRole("heading", { name: "The garden turns dark at night" })).toBeVisible();
  await check.getByRole("button", { name: "Works", exact: true }).click();
  const file = list("niobium/changes").find((f) => f.includes("night"))!;
  await expect.poll(() => read(`niobium/changes/${file}`)).toContain("status: works");
  await page.getByRole("button", { name: "Take back" }).click();
  await expect.poll(() => read(`niobium/changes/${file}`)).toContain("status: needs-check");
});

test("a thought written in the app reaches the project", async () => {
  const before = list("niobium/inbox").length;
  await places().first().click();
  await page.keyboard.press("n");
  await page.getByRole("textbox", { name: "Your thought" }).fill("Make the plants bigger");
  await page.keyboard.press("Enter");
  await expect.poll(() => list("niobium/inbox").length).toBe(before + 1);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a task added on Plan is saved and still there after a reload", async () => {
  await places().nth(1).click();
  const before = list("niobium/roadmap").length;
  await page.getByRole("textbox", { name: "New task" }).fill("Print the garden");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect.poll(() => list("niobium/roadmap").length).toBe(before + 1);
  await page.reload();
  await places().nth(1).click();
  // Exactly one, once the screen has finished arriving.
  await expect(page.locator(".task-row b", { hasText: "Print the garden" })).toHaveCount(1);
});

test("a chosen size makes the whole app bigger", async () => {
  const width = () => page.evaluate(() => window.innerWidth);
  await places().last().click();
  const size = page.getByRole("combobox", { name: "Size" });
  await size.selectOption("100");
  await page.waitForTimeout(500);
  const before = await width();
  await size.selectOption("125");
  await expect.poll(async () => Math.abs((await width()) - before / 1.25)).toBeLessThan(3);
  await size.selectOption("auto");
});

test("the language can be changed, and agents are told", async () => {
  await places().last().click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("pl");
  await expect(page.getByRole("heading", { name: "Ustawienia" })).toBeVisible();
  await expect.poll(() => read("niobium/LANGUAGE.md")).toBe("Polski\n");
});
