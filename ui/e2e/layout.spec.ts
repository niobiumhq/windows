import type { Page } from "@playwright/test";
import { expect, type Lab, test } from "./kit";
import { layoutProblems } from "./layout";

/** The window sizes people end up with: full, snapped to half, tall and narrow, zoomed in. */
const SIZES = [[1280, 820], [900, 600], [700, 900], [640, 410], [1366, 768], [1920, 1040], [2560, 1390]] as const;

/** The places in the sidebar, by position, because their names change with the language. */
const places = (page: Page) => page.locator("nav .place");

async function everyScreen(lab: Lab, page: Page, look: (where: string) => Promise<void>) {
  await lab.sample();
  const count = await places(page).count();
  for (let i = 0; i < count; i++) {
    const place = places(page).nth(i);
    const label = (await place.getAttribute("aria-label"))!;
    await place.click();
    await look(label);
    const tabs = page.locator("main [role=radiogroup] [role=radio]");
    for (let k = 0; k < (await tabs.count()); k++) {
      await tabs.nth(k).click();
      await look(`${label}, tab ${k + 1}`);
    }
    await page.keyboard.press("Escape");
  }
  // Home is first. Checking one change opens over it.
  await places(page).first().click();
  await page.keyboard.press("d");
  await look("checking");
}

// German words are the longest, Polish and Spanish not far behind.
for (const locale of ["en-GB", "pl-PL", "de-DE", "es-ES"])
  test.describe(locale, () => {
    test.use({ locale });
    test(`nothing is broken on any screen, in any window size, ${locale}`, async ({ lab, page }) => {
      test.setTimeout(300_000);
      const found: string[] = [];
      await everyScreen(lab, page, async (where) => {
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          for (const p of await layoutProblems(page)) found.push(`${where} at ${width}×${height}: ${p}`);
        }
        await page.setViewportSize({ width: 1280, height: 820 });
      });
      expect(found).toEqual([]);
    });
  });
