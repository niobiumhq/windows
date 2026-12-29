import { test } from "@playwright/test";

/** Draws the picture that chats and social sites show next to a link. Run with SITE_SHOTS=1, then build again. */
test.skip(!process.env.SITE_SHOTS, "only when drawing pictures");
test.use({ viewport: { width: 1200, height: 630 }, colorScheme: "dark" });

test("preview", async ({ page }) => {
  await page.goto("/windows/");
  await page.addStyleTag({ content: ".top nav, .lang, .get, .try, .knows { visibility: hidden } .hero { padding-top: 40px } .try, .knows { margin-top: 0 } .knows { height: 0 }" });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "public/preview.png" });
});
