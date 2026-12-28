import { expect, test } from "./kit";

/**
 * Presses every button on every screen once, the way a curious person would.
 * No press may break the page. The errors are caught by the kit.
 */
// The six places in the sidebar, and Settings, which is the last button under them.
for (const screen of [0, 1, 2, 3, 4, 5, -1])
  test(`every button on screen ${screen < 0 ? "Settings" : screen + 1} can be pressed`, async ({ lab, page }) => {
    test.setTimeout(180_000);
    page.on("dialog", (d) => d.dismiss());
    await lab.sample();
    const open = async () => {
      await page.goto(lab.url);
      await expect(page.locator("nav .place").first()).toBeVisible();
      await page.locator("nav .place").nth(screen).click(); // -1 counts from the end.
      await page.waitForTimeout(300);
    };
    await open();
    const buttons = page.locator("main button:visible");
    const count = await buttons.count();
    for (let i = 0; i < count; i++) {
      // Each press starts from a fresh page, so one button cannot hide the next.
      await open();
      const b = buttons.nth(i);
      if (!(await b.isVisible().catch(() => false)) || !(await b.isEnabled())) continue;
      const label = (await b.getAttribute("aria-label")) || (await b.innerText());
      await test.step(`press "${label.slice(0, 50)}"`, async () => {
        await b.click({ timeout: 5_000 });
        await page.waitForTimeout(250);
        await expect(page.locator("body"), `the page is empty after "${label}"`).not.toBeEmpty();
        await expect(page.locator("#root > *").first()).toBeVisible();
      });
    }
  });
