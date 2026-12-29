import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "./kit";

/**
 * Draws the pictures of the app for the website, in every language and both themes.
 * Not a check, so it only runs when asked for:
 *   $env:SITE_SHOTS = 1; npm run e2e -- site-shots
 */
test.skip(!process.env.SITE_SHOTS, "only draws pictures for the website");

const OUT = resolve(import.meta.dirname, "../../site/public/shots");
/** The place in the sidebar and the tab in it, by position, because names change with the language. */
const VIEWS = { away: [2, 0], why: [4, 0], tried: [3, 1], lines: [3, 2] } as const;

for (const locale of ["en", "pl", "de", "es"])
  for (const colorScheme of ["dark", "light"] as const)
    test.describe(() => {
      test.use({ locale, colorScheme, viewport: { width: 900, height: 600 }, deviceScaleFactor: 2 });
      test(`pictures ${locale} ${colorScheme}`, async ({ lab, page }) => {
        mkdirSync(OUT, { recursive: true });
        const shoot = async (name: string) => {
          await page.mouse.move(899, 599);
          await page.waitForTimeout(500);
          const png = (await page.screenshot()).toString("base64");
          // The browser makes the WebP, so no picture library is needed.
          const webp = await page.evaluate(async (data) => {
            const img = new Image();
            img.src = `data:image/png;base64,${data}`;
            await img.decode();
            const c = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
            c.getContext("2d")!.drawImage(img, 0, 0);
            return c.toDataURL("image/webp", 0.86).split(",")[1];
          }, png);
          writeFileSync(resolve(OUT, `${name}-${locale}-${colorScheme}.webp`), Buffer.from(webp, "base64"));
        };
        await lab.sample();
        const places = page.locator("nav .place");
        for (const [name, [place, tab]] of Object.entries(VIEWS)) {
          await places.nth(place).click();
          if (tab) await page.locator("main [role=radiogroup] [role=radio]").nth(tab).click();
          await shoot(name);
        }
        // The newest change, opened, showing what taking it back would do.
        await places.nth(2).click();
        await page.getByText("See your whole week at a glance").first().click();
        const undo = page.getByRole("dialog").locator("button:has(.lucide-undo-2, .lucide-undo2)").first();
        await undo.click();
        const slip = page.locator(".slip").filter({ has: page.locator(".btn") });
        await expect(slip).toBeVisible();
        await page.waitForTimeout(600);
        await slip.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await shoot("undo");
      });
    });
