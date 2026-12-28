import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./kit";

test("plan: add, order with the keyboard and by dragging, finish", async ({ lab, page }) => {
  await lab.sample();
  await lab.go("Plan");
  await page.getByRole("textbox", { name: "New task" }).fill("Print the garden");
  await page.getByRole("radio", { name: "Large" }).click();
  await page.keyboard.press("Tab");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const rows = page.locator(".task-row b");
  await expect(rows).toHaveText(["Rename a habit", "Save the garden to a file", "A garden for the whole family", "Print the garden"]);
  await page.getByRole("button", { name: /Move “?Print the garden”? up/ }).press("Enter");
  await expect(rows).toHaveText(["Rename a habit", "Save the garden to a file", "Print the garden", "A garden for the whole family"]);
  await page.waitForTimeout(500); // The rows are still gliding.
  const grip = page.locator(".task-row .grip");
  const from = (await grip.nth(2).boundingBox())!;
  const to = (await grip.nth(0).boundingBox())!;
  await page.mouse.move(from.x + 5, from.y + 8);
  await page.mouse.down();
  await page.mouse.move(from.x + 5, from.y - 30, { steps: 8 });
  await page.mouse.move(to.x + 5, to.y - 14, { steps: 14 });
  await page.mouse.up();
  await expect(rows.first()).toHaveText("Print the garden");
  await page.reload();
  await lab.go("Plan");
  await expect(rows.first()).toHaveText("Print the garden");
});

test("Enter presses the focused button, also while a row is highlighted", async ({ lab, page }) => {
  await lab.sample();
  for (const s of ["Plan", "History"]) {
    await lab.go(s);
    await page.keyboard.press("j");
    await page.getByRole("navigation", { name: "Tools" }).getByRole("button", { name: "Settings" }).press("Enter");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // And Enter still opens the highlighted row, right after a tab was clicked.
    await lab.go(s);
    await page.keyboard.press("j");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  }
});

test("the planner explains its suggestion", async ({ lab, page }) => {
  await lab.sample();
  await lab.go("Settings");
  await page.getByRole("button", { name: "Codex", exact: true }).click();
  await page.getByRole("textbox", { name: "Model" }).fill("my model");
  await lab.go("Home");
  await page.getByRole("region", { name: "Next step" }).getByRole("button").first().click();
  await expect(page.getByText(/Suggested:/)).toContainText("Codex, my model");
  await page.getByRole("button", { name: "Copy start prompt" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("Rename a habit");
});

test("find: typing, arrows and Enter open an entry", async ({ lab, page }) => {
  await lab.sample();
  await page.keyboard.press("Control+k");
  await page.keyboard.type("google");
  await expect(page.getByRole("option")).toContainText(["Sync the garden through Google Drive"]);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Sync the garden through Google Drive" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+5");
  await expect(page.getByRole("heading", { name: "Why is it like this?" })).toBeVisible();
});

test("why is it like this: decisions, changes and red lines of a file", async ({ lab, page }) => {
  await lab.sample();
  await lab.go("Files");
  await page.getByRole("button", { name: /^storage\.js/ }).click();
  await expect(page.getByRole("heading", { name: "Decisions behind it" })).toBeVisible();
  await expect(page.getByText("Red line", { exact: true })).toBeVisible();
});

test("passport: parts can be left out, and a secret stops it", async ({ lab, page }) => {
  await lab.sample();
  await lab.go("Share");
  const text = page.getByLabel("Summary text");
  await expect(text).toContainText("Red lines:");
  await page.getByRole("switch", { name: "Red lines" }).click();
  await expect(text).not.toContainText("Red lines:");
  await page.getByRole("button", { name: "Copy the summary" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("Bean Garden");
  const f = `niobium/decisions/${lab.list("niobium/decisions").find((x) => x.includes("where"))}`;
  lab.write(f, lab.read(f).replace(/## Why this one/, (h) => `${h}\nUse ghp_${"a1B2c3D4e5".repeat(4).slice(0, 36)} to log in.`));
  await expect(page.locator(".slip.bad")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy the summary" })).toHaveCount(0);
});

test("build film: draws, plays, scrubs and saves a real video", async ({ lab, page }) => {
  await lab.sample();
  await page.keyboard.press("t");
  await page.getByRole("button", { name: "Make a film" }).click();
  const pixels = () => page.locator("canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL().length);
  await expect.poll(pixels).toBeGreaterThan(20_000);
  const scrub = page.getByRole("slider", { name: "Position in the film" });
  await expect(scrub).not.toHaveAttribute("max", "1"); // The film has loaded.
  await scrub.fill("3");
  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(async () => +(await scrub.inputValue())).toBeGreaterThan(3.5);
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("switch", { name: "Show what was built" }).click();
  const got = page.waitForEvent("download", { timeout: 35_000 });
  await page.getByRole("button", { name: "Save as a video" }).click();
  const d = await got;
  expect(d.suggestedFilename()).toMatch(/^Bean Garden build film\.(mp4|webm)$/);
  expect(readFileSync(await d.path()).length).toBeGreaterThan(100_000);
});

for (const theme of ["light", "dark"] as const)
  test(`accessibility on every screen, ${theme}`, async ({ lab, page }) => {
    // Visits every screen, which takes about 40 seconds on a CI machine.
    test.slow();
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await page.goto(lab.url);
    const found: string[] = [];
    const look = async (where: string) => {
      await page.waitForTimeout(450);
      // Half-faded text has no contrast. Wait until everything has arrived.
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      for (const v of r.violations) found.push(`${where}: ${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`);
    };
    await look("welcome");
    await lab.sample();
    await look("home");
    for (const s of ["History", "Plan", "Memory", "Files", "Share", "Settings"]) {
      await lab.go(s);
      await look(s);
    }
    await lab.go("Memory");
    for (const s of ["Didn't work", "Red lines", "Thoughts"]) {
      await page.getByRole("radio", { name: s }).click();
      await look(s);
    }
    await lab.go("Home");
    await page.keyboard.press("d");
    await look("check");
    await page.keyboard.press("Escape");
    await page.getByRole("region", { name: "Decide" }).getByRole("button").first().click();
    await look("decide");
    await page.getByRole("button", { name: "Open the full page" }).click();
    await look("decision page");
    await page.keyboard.press("Escape");
    await page.getByRole("region", { name: "Next step" }).getByRole("button").first().click();
    await look("next step");
    await page.getByRole("region", { name: "Check" }).getByRole("button").first().click();
    await page.getByRole("button", { name: "Open the full page" }).click();
    await look("change page");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+k");
    await look("find");
    await page.keyboard.press("Escape");
    // Find is still fading out for a moment, and T does nothing while anything is open.
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.keyboard.press("t");
    await look("back in time");
    await page.getByRole("button", { name: "Make a film" }).click();
    await look("the film");
    expect(found).toEqual([]);
  });

test("back in time: the days can be walked with keys and buttons", async ({ lab, page }) => {
  await lab.sample();
  await page.keyboard.press("t");
  const space = page.getByRole("dialog", { name: "Back in time" });
  const day = space.getByRole("status");
  const later = space.getByRole("button", { name: "Later day" });
  await expect(later).toBeDisabled();
  await expect(space.getByRole("button", { name: /See your whole week at a glance/ })).toBeVisible();
  const newest = (await day.textContent())!;
  await page.keyboard.press("ArrowLeft");
  await expect(day).not.toHaveText(newest);
  await page.keyboard.press("ArrowRight");
  await expect(day).toHaveText(newest);
  await space.getByRole("button", { name: /See your whole week at a glance/ }).click();
  const full = page.getByRole("dialog", { name: "See your whole week at a glance" });
  await expect(full).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(full).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(space).toBeHidden();
  await page.getByRole("button", { name: "Go back in time" }).click();
  await expect(space).toBeVisible();
  for (const [width, height] of [[900, 600], [700, 900], [640, 410]]) {
    await page.setViewportSize({ width, height });
    for (const name of ["Make a film", "Earlier day", "Back to today"]) {
      const b = (await space.getByRole("button", { name, exact: true }).boundingBox())!;
      expect(b.y >= 0 && b.x >= 0 && b.y + b.height <= height && b.x + b.width <= width, `${name} at ${width}×${height}`).toBe(true);
    }
  }
  await space.getByRole("button", { name: "Back to today" }).click();
  await expect(space).toBeHidden();
});

test("small and zoomed windows: nothing is cut off", async ({ lab, page }) => {
  await lab.sample();
  for (const [width, height] of [[1280, 820], [900, 600], [640, 410]]) {
    await page.setViewportSize({ width, height });
    for (const s of ["Home", "History", "Plan", "Memory", "Files", "Share", "Settings"]) {
      await lab.go(s);
      await page.waitForTimeout(120);
      const over = await page.evaluate(() => {
        const wide = document.documentElement.scrollWidth - innerWidth;
        const main = document.querySelector("main .page")!;
        const off = [...main.querySelectorAll("button, h1, h2, input")].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.right > innerWidth + 1 && !e.closest(".film");
        });
        return [wide > 0 ? `page ${wide}` : "", ...off.slice(0, 3).map((e) => (e.textContent || e.getAttribute("aria-label") || e.tagName).slice(0, 40))].filter(Boolean);
      });
      expect(over, `${s} at ${width}×${height}`).toEqual([]);
    }
  }
});

test("answering on Home works in small windows too", async ({ lab, page }) => {
  await lab.sample();
  for (const [width, height] of [[1280, 820], [900, 600], [700, 900], [640, 410]]) {
    await page.setViewportSize({ width, height });
    await page.keyboard.press("d");
    const stage = page.getByRole("region", { name: "Check", exact: true });
    const send = stage.getByRole("button", { name: "Send it back" });
    await send.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500); // The form is still sliding in.
    const [a, b] = [(await stage.boundingBox())!, (await send.boundingBox())!];
    expect(b.y + b.height, `inside the card at ${width}×${height}`).toBeLessThanOrEqual(a.y + a.height);
    await page.keyboard.press("Escape");
    await page.getByRole("region", { name: "Decide", exact: true }).getByRole("button").first().click();
    // The card that was picked comes into view, also when it lay further down.
    await expect(page.getByRole("heading", { name: "Where did we leave off?" })).toBeInViewport();
    const choose = page.getByRole("button", { name: /^Choose: A notification/ });
    expect((await choose.boundingBox())!.height, `a whole button at ${width}×${height}`).toBeGreaterThan(30);
    await page.getByRole("region", { name: "Check", exact: true }).getByRole("button").first().click();
  }
});

test("reduced motion keeps things still", async ({ lab, page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await lab.sample();
  await page.getByRole("button", { name: "Open the full page" }).click();
  const y = await page.getByRole("dialog").evaluate((e) => getComputedStyle(e).transform);
  expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(y);
});

test("a thousand entries: Home is there within a second", async ({ lab, page }) => {
  await lab.sample();
  mkdirSync(join(lab.garden, "niobium/changes"), { recursive: true });
  for (let i = 0; i < 1000; i++) {
    const d = new Date(Date.UTC(2025, 0, 1) + i * 8 * 3600e3).toISOString();
    const id = `${d.slice(0, 10).replace(/-/g, "")}-${d.slice(11, 16).replace(":", "")}-thing-${i.toString(36).padStart(4, "0")}`;
    writeFileSync(join(lab.garden, `niobium/changes/${id}.md`), `---\nid: ${id}\ntype: logic\nstatus: works\nagent: claude-code\nsize: S\ncreated: ${d.slice(0, 16)}\n---\n\n# Thing number ${i}\n\n## What\n${"Something small changed here. ".repeat(12)}\n\n## How to check\n1. Look at it.\n`);
  }
  // Windows takes a second or two to read a thousand files it has never seen (virus scan).
  // That is the disk, not the app, so they are opened once before the clock starts.
  await page.goto(lab.url);
  await expect(page.getByRole("heading", { name: "Where did we leave off?" })).toBeVisible({ timeout: 30_000 });
  await page.goto("about:blank");
  const t = Date.now();
  await page.goto(lab.url);
  await expect(page.getByRole("heading", { name: "Where did we leave off?" })).toBeVisible();
  const ms = Date.now() - t;
  console.log(`Home with 1,000 entries: ${ms} ms`);
  expect(ms).toBeLessThan(1000);
  await lab.go("History");
  await expect(page.getByRole("button", { name: /Thing number 999/ })).toBeVisible();
});

test("the corner shows the project's own icon", async ({ lab, page }) => {
  await lab.sample();
  const corner = page.locator(".project > button .project-icon");
  await expect(corner).toHaveText("B");
  // A style of the same name elsewhere must not stretch it.
  expect(await corner.boundingBox()).toMatchObject({ width: 24, height: 24 });
  lab.write("public/favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>`);
  await page.reload();
  await expect(corner).toHaveAttribute("src", /^data:image\/svg\+xml;base64,/);
});

test("a false alarm about a key can be put away for good", async ({ lab, page }) => {
  await lab.sample();
  // Put together here, so that this file is not an alarm itself.
  lab.write("example.env", `DATABASE_URL=postgres://admin:${["Hunter2", "xyz9!Qp"].join("")}@db.local/app\n`);
  lab.git(["add", "example.env"]);
  lab.git(["commit", "-m", "Add an example"]);
  await page.reload();
  const alarm = page.getByText("A password or key is in the project's history");
  await expect(alarm).toBeVisible();
  await page.getByRole("button", { name: "It's not a real key" }).click();
  await expect(alarm).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Where did we leave off?" })).toBeVisible();
  await expect(alarm).toHaveCount(0);
});

test("a picture chosen in Settings shows in the corner", async ({ lab, page }) => {
  await lab.sample();
  lab.write("picked.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4"/></svg>`);
  // The test version has no file dialog, so the choice is made the way the button makes it.
  const done = await page.request.post(`${lab.url}/api/set_icon`, { data: { path: lab.garden, file: join(lab.garden, "picked.svg") } });
  expect(done.ok()).toBe(true);
  await page.reload();
  await expect(page.locator(".project > button img.project-icon")).toBeVisible();
  expect(lab.list("niobium")).toContain("icon.svg");
});
