import { expect, test } from "./kit";

type Page = import("@playwright/test").Page;
const card = (p: Page, name: string) => p.getByRole("region", { name, exact: true });
/** Brings a waiting pile from the side to the middle. */
const bring = (p: Page, name: string) => card(p, name).getByRole("button").first().click();

test("works: the card moves on, the file says who tested it, and it can be taken back", async ({ lab, page }) => {
  await lab.sample();
  const head = lab.git(["rev-parse", "HEAD"]);
  const check = card(page, "Check");
  await expect(check.getByRole("heading", { name: "The garden turns dark at night" })).toBeVisible();
  await check.getByRole("button", { name: "Works", exact: true }).click();
  await expect(check.getByRole("heading", { name: "See your whole week at a glance" })).toBeVisible();
  const file = lab.list("niobium/changes").find((f) => f.includes("night"))!;
  expect(lab.read(`niobium/changes/${file}`)).toContain("status: works");
  // The answer waits in the file for the agent's next commit.
  expect(lab.git(["rev-parse", "HEAD"])).toBe(head);
  await page.getByRole("button", { name: "Take back" }).click();
  await expect(check.getByRole("heading", { name: "The garden turns dark at night" })).toBeVisible();
  expect(lab.read(`niobium/changes/${file}`)).toContain("status: needs-check");
});

test("doesn't work: the reason reaches the graveyard and the task goes back on top", async ({ lab, page }) => {
  await lab.sample();
  await card(page, "Check").getByRole("button", { name: "Doesn't work" }).click();
  const check = card(page, "Check");
  await check.getByRole("button", { name: "It looks wrong" }).click();
  await check.getByRole("textbox", { name: "What went wrong?" }).pressSequentially(" The text is black on dark green.");
  await check.getByRole("textbox", { name: "What should it try instead?" }).fill("Use a light text colour");
  await check.getByRole("button", { name: "Send it back" }).click();
  await lab.toast(/Sent back/);
  await expect(check.getByRole("button", { name: "Copy prompt for agent" })).toBeVisible();
  await check.getByRole("button", { name: "Done" }).click();
  await expect(check.getByRole("heading", { name: "See your whole week at a glance" })).toBeVisible();
  await bring(page, "Next step");
  await expect(card(page, "Next step").getByRole("heading", { name: "A dark garden for the evening" })).toBeVisible();
  await lab.go("Memory");
  await page.getByRole("radio", { name: "Didn't work" }).click();
  await expect(page.getByText("It looks wrong. The text is black on dark green.")).toBeVisible();
  await expect(page.getByText("Use a light text colour")).toBeVisible();
});

test("a whole check with the keyboard only", async ({ lab, page }) => {
  await lab.sample();
  const box = page.getByRole("textbox", { name: "What went wrong?" });
  // The keys start listening a moment after the first picture, faster than any person but not any test.
  await expect(async () => {
    await page.keyboard.press("d");
    await expect(box).toBeFocused({ timeout: 1000 });
  }).toPass();
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await page.keyboard.press("w");
  await page.keyboard.press("Enter");
  await expect(card(page, "Check").getByRole("heading", { name: "See your whole week at a glance" })).toBeVisible();
});

test("decide: one tap in the middle of Home", async ({ lab, page }) => {
  await lab.sample();
  await bring(page, "Decide");
  await card(page, "Decide").getByRole("button", { name: "Choose: A quiet hint inside the app" }).click();
  await lab.toast("Decided: A quiet hint inside the app.");
  const f = lab.list("niobium/decisions").find((x) => x.includes("reminder"))!;
  expect(lab.read(`niobium/decisions/${f}`)).toMatch(/choice: A quiet hint inside the app/);
});

test("decide: on the full page, with an own answer and a reason", async ({ lab, page }) => {
  await lab.sample();
  await bring(page, "Decide");
  await card(page, "Decide").getByRole("button", { name: "Answer in your own words" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("button", { name: "Decide" })).toBeDisabled();
  await sheet.getByRole("textbox", { name: "Your own answer" }).fill("A quiet hint, on Sundays only");
  await sheet.getByRole("textbox", { name: "Your reason" }).fill("Notifications annoy me");
  await sheet.getByRole("button", { name: "Decide" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText("No open questions")).toBeVisible();
  const f = lab.list("niobium/decisions").find((x) => x.includes("reminder"))!;
  expect(lab.read(`niobium/decisions/${f}`)).toMatch(/status: decided[\s\S]*on Sundays only[\s\S]*Notifications annoy me/);
});

test("a thought is saved for the next agent, with the N key and in the conversation", async ({ lab, page }) => {
  await lab.sample();
  const before = lab.list("niobium/inbox").length;
  await page.keyboard.press("n");
  await page.getByRole("textbox", { name: "Your thought" }).fill("Make the plants bigger");
  await page.keyboard.press("Enter");
  await lab.toast(/Your next agent reads it first/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await lab.go("Memory");
  await page.getByRole("radio", { name: "Thoughts" }).click();
  await expect(page.getByText("Make the plants bigger")).toBeVisible();
  await page.getByRole("textbox", { name: "Your thought" }).fill("The green is too bright");
  await page.keyboard.press("Enter");
  await expect(page.locator(".mine", { hasText: "The green is too bright" })).toBeVisible();
  expect(lab.list("niobium/inbox")).toHaveLength(before + 2);
});

test("undo and bring back change the real files and keep newer work", async ({ lab, page }) => {
  await lab.sample();
  expect(lab.read("style.css")).toContain("prefers-color-scheme: dark");
  await lab.go("History");
  await page.getByRole("button", { name: /The garden turns dark at night/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Undo this change" }).click();
  await expect(sheet.getByText("style.css")).toBeVisible();
  await sheet.locator(".slip .btn.accent", { hasText: "Undo this change" }).click();
  await lab.toast(/Undone/);
  expect(lab.read("style.css")).not.toContain("prefers-color-scheme: dark");
  expect(lab.read("app.js")).toContain("week");
  await page.getByRole("button", { name: /The garden turns dark at night/ }).click();
  // Esc works even after the pressed button has gone.
  await sheet.getByRole("button", { name: "Bring it back" }).click();
  await expect(sheet.locator(".slip .btn.accent")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await page.getByRole("button", { name: /The garden turns dark at night/ }).click();
  await sheet.getByRole("button", { name: "Bring it back" }).click();
  await sheet.locator(".slip .btn.accent", { hasText: "Bring it back" }).click();
  await lab.toast(/It's back/);
  expect(lab.read("style.css")).toContain("prefers-color-scheme: dark");
});

test("a page opened while the last one is still closing can be used", async ({ lab, page }) => {
  await lab.sample();
  await lab.go("History");
  const row = page.getByRole("button", { name: /The garden turns dark at night/ });
  await row.click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await row.click();
  await page.waitForTimeout(700); // Past the end of the old page's closing.
  await sheet.getByRole("button", { name: "Undo this change" }).click({ timeout: 5000 });
});

test("undo stops at unsaved work, explains, and offers the way out", async ({ lab, page }) => {
  await lab.sample();
  lab.write("style.css", `/* my own edit */\n${lab.read("style.css")}`);
  await lab.go("History");
  await page.getByRole("button", { name: /The garden turns dark at night/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Undo this change" }).click();
  await expect(sheet.getByText("This can't be undone right now")).toBeVisible();
  expect(lab.read("style.css")).toContain("my own edit");
  await sheet.getByRole("button", { name: "Save the current work first" }).click();
  await sheet.locator(".slip .btn.accent", { hasText: "Undo this change" }).click();
  await lab.toast(/Undone/);
  expect(lab.read("style.css")).toContain("my own edit");
});

test("work an agent writes while the app is open appears by itself", async ({ lab, page }) => {
  await lab.sample();
  lab.write("niobium/changes/20270101-0900-big-button-aa11.md", "---\nid: 20270101-0900-big-button-aa11\ntype: ui\nstatus: needs-check\nagent: codex\nsize: S\ncreated: 2027-01-01T09:00\n---\n\n# A bigger button\n\n## What\nThe button is easier to hit.\n\n## How to check\n1. Open the app.\n2. Press the button.\n");
  await lab.go("History");
  await expect(page.getByRole("button", { name: /A bigger button/ })).toBeVisible();
  // Finished work without notes is reported, not hidden.
  lab.write("extra.js", "1\n");
  lab.git(["add", "extra.js"]);
  lab.git(["commit", "-qm", "Sneaky change"]);
  await lab.go("History");
  await expect(page.getByText("1 change has no notes")).toBeVisible();
  await expect(page.getByText(/Sneaky change/)).toBeVisible();
});

test("red lines: a crossing is noticed, and nobody else can change them", async ({ lab, page }) => {
  await lab.sample();
  lab.write("storage.js", `${lab.read("storage.js")}\n// changed\n`);
  lab.git(["commit", "-qam", "Change how habits are saved"]);
  await expect(page.getByText("A red line was crossed")).toBeVisible();
  const mine = lab.read("niobium/RULES.md");
  lab.write("niobium/RULES.md", mine.replace(/^- .*$/m, "- Agents may do anything."));
  await page.getByRole("button", { name: "Review" }).click();
  await expect(page.getByText("- Agents may do anything.")).toBeVisible();
  await page.getByRole("button", { name: "Restore my version" }).click();
  await lab.toast("Your version is back.");
  expect(lab.read("niobium/RULES.md")).toBe(mine);
});

test("proof can be added and enlarged", async ({ lab, page }) => {
  await lab.sample();
  await card(page, "Check").getByRole("button", { name: "Open the full page" }).click();
  const sheet = page.getByRole("dialog");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await sheet.locator("input[type=file]").setInputFiles({ name: "my shot.png", mimeType: "image/png", buffer: png });
  await expect(sheet.getByRole("button", { name: /Enlarge/ })).toHaveCount(2);
  await sheet.getByRole("button", { name: /Enlarge/ }).first().click();
  await expect(page.getByRole("dialog")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(1);
});

test("an agent marking a task done shows as claimed until the human confirms it", async ({ lab, page }) => {
  await lab.sample();
  const f = `niobium/roadmap/${lab.list("niobium/roadmap").find((x) => x.includes("rename"))}`;
  lab.write(f, lab.read(f).replace("status: todo", "status: done"));
  await lab.go("Plan");
  const done = page.locator("section", { has: page.getByRole("heading", { name: "Done", exact: true }) });
  const row = done.getByRole("button", { name: /^Rename a habit/ });
  await expect(row).toContainText("Claimed, not confirmed by you");
  const box = done.getByRole("checkbox", { name: "Done: Rename a habit" });
  await expect(box).toHaveAttribute("aria-checked", "false");
  await box.click();
  await lab.toast("Marked as done.");
  await expect(box).toHaveAttribute("aria-checked", "true");
  await expect(row).not.toContainText("Claimed");
});
