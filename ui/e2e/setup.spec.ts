import { cpSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./kit";

test("a new project: every line is shown, a line can be left out, own text survives", async ({ lab, page }) => {
  const at = join(lab.dir, "project");
  const own = "# My rules\r\n\r\nAlways be kind.\r\n";
  lab.write("AGENTS.md", own, at);
  lab.write("index.html", "<h1>Hi</h1>", at);
  lab.write(".env", "TOKEN=abc", at);
  lab.write("notes.txt", `ghp_${"a1B2c3D4e5".repeat(4).slice(0, 36)}`, at);
  await page.goto(lab.url);
  await page.getByRole("button", { name: "Choose your project" }).click();
  await expect(page.getByRole("heading", { name: "What are you building?" })).toBeVisible();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Tiny Shop");
  await page.getByRole("textbox", { name: "In one sentence" }).fill("A shop for tiny things");
  await page.getByRole("textbox", { name: /What should happen next/ }).fill("Add a cart");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox", { name: "Never spend money or create paid accounts." }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  // Nothing is touched before the person agrees.
  expect(lab.list("niobium", at)).toEqual([]);
  expect(lab.list(".git", at)).toEqual([]);
  await page.getByRole("button", { name: "Start a history" }).click();
  await expect(page.getByText(/Left out: notes\.txt/)).toBeVisible();
  expect(lab.git(["ls-files"], at).split("\n").sort()).toEqual([".gitignore", "AGENTS.md", "index.html"]);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "This is all that gets added" })).toBeVisible();
  const agents = page.getByRole("button", { name: /^AGENTS\.md/ });
  await expect(agents).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: /Leave out line 3$/ }).first().click();
  await expect(page.getByRole("button", { name: /Add line 3 back/ })).toBeVisible();
  expect(lab.list("niobium", at)).toEqual([]);
  await page.getByRole("button", { name: /^Add \d+ files$/ }).click();
  await expect(page.getByRole("heading", { name: "Your project has a memory" })).toBeVisible();
  expect(lab.read("AGENTS.md", at).startsWith(own)).toBe(true);
  expect(lab.read("niobium/RULES.md", at)).toContain("Never spend money");
  await page.getByRole("button", { name: "Copy the first request" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/niobium/i);
  await page.getByRole("button", { name: "Open the project" }).click();
  await expect(page.getByRole("heading", { name: "Add a cart" })).toBeVisible();
  await expect(page.locator(".ribbon .said")).toHaveText("Planned");

  // And away again: a stale preview reloads instead of closing, and own text is restored.
  await lab.go("Settings");
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Remove from/ })).toBeVisible();
  lab.write("AGENTS.md", `${lab.read("AGENTS.md", at)}\n<!-- extra -->\n`, at);
  await page.getByRole("button", { name: /^Remove from/ }).click();
  await lab.toast(/changed since the preview/i);
  await expect(page.getByRole("button", { name: /^Remove from/ })).toBeVisible();
  lab.write("AGENTS.md", lab.read("AGENTS.md", at).replace("\n<!-- extra -->\n", ""), at);
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("button", { name: /^Remove from/ }).click();
  await lab.toast(/Removed/);
  expect(lab.read("AGENTS.md", at)).toBe(own);
  expect(lab.list("niobium", at)).toContain("STATE.md");
});

test("someone else's project shows nothing before it is trusted", async ({ lab, page }) => {
  await lab.sample();
  cpSync(lab.garden, join(lab.dir, "project"), { recursive: true });
  await page.getByRole("button", { name: /Habit Garden/ }).first().click();
  await page.getByRole("button", { name: "Open a project" }).click();
  await expect(page.getByRole("heading", { name: "Do you know this project?" })).toBeVisible();
  await expect(page.getByText("Everything must work without the internet.")).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("heading", { name: "Where did we leave off?" })).toBeVisible();
  await page.getByRole("button", { name: /Habit Garden/ }).first().click();
  await page.getByRole("button", { name: "Open a project" }).click();
  await page.getByRole("button", { name: "I trust this project" }).click();
  await expect(page.getByRole("heading", { name: "Where did we leave off?" })).toBeVisible();
  // What was tested before counts. A new “works” that only a file says is a claim.
  await lab.go("History");
  await expect(page.getByRole("button", { name: /Warm paper colours/ })).not.toContainText("Claimed");
  const at = join(lab.dir, "project");
  const f = `niobium/changes/${lab.list("niobium/changes", at).find((x) => x.includes("night"))}`;
  lab.write(f, lab.read(f, at).replace("needs-check", "works"), at);
  await expect(page.getByRole("button", { name: /The garden turns dark at night/ })).toContainText("Claimed");
});

test("deleting the notes needs the name and never touches code", async ({ lab, page }) => {
  await lab.sample();
  const code = lab.read("app.js");
  await lab.go("Settings");
  await page.getByRole("button", { name: "Delete…" }).click();
  const sure = page.getByRole("button", { name: "Delete the notes" });
  await expect(sure).toBeDisabled();
  await page.getByLabel(/to confirm/).fill("Habit Garden");
  await sure.click();
  await expect(page.getByRole("heading", { name: "Your project remembers" })).toBeVisible();
  expect(lab.list("niobium")).toEqual([]);
  expect(lab.read("app.js")).toBe(code);
});
