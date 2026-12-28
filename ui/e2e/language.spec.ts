import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "./kit";

test.use({ locale: "pl-PL" });

test("speaks the language of Windows, and another one when asked", async ({ lab, page }) => {
  const data = join(lab.dir, "data");
  const bridge = resolve(import.meta.dirname, "../../target/release/niobium-bridge");
  const root = execFileSync(bridge, ["sample", data], { encoding: "utf8" }).trim();
  writeFileSync(join(data, "projects.json"), JSON.stringify([{ root, name: "Bean Garden", opened: "" }]));
  await page.goto(lab.url);
  await expect(page.getByRole("heading", { name: "Na czym skończyliśmy?" })).toBeVisible();
  await page.getByRole("button", { name: "Ustawienia" }).click();
  await page.getByRole("combobox", { name: "Język" }).selectOption("de");
  await expect(page.getByRole("heading", { name: "Einstellungen" })).toBeVisible();
  await expect.poll(() => lab.read("niobium/LANGUAGE.md")).toBe("Deutsch\n");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.getByRole("heading", { name: "Wo waren wir stehen geblieben?" })).toBeVisible();
});
