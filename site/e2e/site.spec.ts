import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import de from "../src/text/de";
import en from "../src/text/en";
import es from "../src/text/es";
import pl from "../src/text/pl";

const TEXT = { en, pl, de, es };
const at = (lang: string) => (lang === "en" ? "/windows/" : `/windows/${lang}/`);
const LANGS = Object.keys(TEXT) as (keyof typeof TEXT)[];

test.describe("language", () => {
  for (const [locale, lang] of [["en-GB", "en"], ["pl-PL", "pl"], ["de-AT", "de"], ["es-MX", "es"], ["fr-FR", "en"]] as const)
    test.describe(() => {
      test.use({ locale });
      test(`a visitor with ${locale} reads ${lang}`, async ({ page }) => {
        await page.goto("/windows/");
        await expect(page).toHaveURL(new RegExp(`${at(lang)}$`));
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        await expect(page.getByRole("heading", { level: 1 })).toContainText(TEXT[lang].hero.title[1].replace(/\u00a0/g, " "));
      });
    });
  test.describe(() => {
    test.use({ locale: "pl-PL" });
    test("a chosen language wins over the browser's", async ({ page }) => {
      await page.goto("/windows/");
      await expect(page).toHaveURL(/\/pl\/$/);
      await page.getByRole("combobox").selectOption("en");
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await page.goto("/windows/");
      await expect(page).toHaveURL(/\/windows\/$/);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    });
  });
});

test("the desk takes answers, and starts over", async ({ page }) => {
  await page.goto("/windows/");
  const d = en.desk;
  const desk = page.getByRole("region", { name: d.label });
  const tab = (name: string) => desk.getByRole("tab", { name });
  await desk.getByRole("button", { name: d.works, exact: true }).click();
  await expect(desk.getByRole("heading", { name: d.checks[1].title })).toBeVisible();
  await expect(desk.getByRole("status")).toHaveText(d.saved);
  await expect(desk.locator(".track .landed")).toHaveCount(1);
  // The answered card is still fading out.
  await expect(desk.getByRole("button", { name: d.fails })).toHaveCount(1);
  await desk.getByRole("button", { name: d.fails }).click();
  await expect(desk.getByRole("button", { name: d.send })).toBeDisabled();
  await desk.getByRole("button", { name: d.reasons[1] }).click();
  await desk.getByRole("button", { name: d.send }).click();
  await expect(desk.getByRole("heading", { name: d.caught })).toBeVisible();
  await tab(d.decide).click();
  await desk.getByRole("button", { name: `${d.decision.choose}: ${d.decision.options[0].name}` }).click();
  await expect(page.locator(".hero")).toHaveAttribute("data-done");
  await tab(d.next).click();
  await desk.getByRole("button", { name: d.task.copy }).click();
  await expect(desk.getByRole("button", { name: d.task.copied })).toBeVisible();
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, "")).toBe(d.task.prompt);
  await tab(d.check).click();
  await desk.getByRole("button", { name: d.again }).click();
  await expect(desk.getByRole("heading", { name: d.checks[0].title })).toBeVisible();
});

test("scrolling walks back through the days, and the questions open", async ({ page }) => {
  await page.goto("/windows/");
  const go = (part: number) => page.evaluate((f) => {
    const e = document.querySelector<HTMLElement>(".past")!;
    scrollTo({ top: e.getBoundingClientRect().top + scrollY + (e.offsetHeight - innerHeight) * f, behavior: "instant" });
  }, part);
  await go(0);
  await expect(page.locator(".when b")).toHaveText("26");
  await go(1);
  await expect(page.locator(".when b")).toHaveText("16");
  await page.getByRole("button", { name: en.ask.items.lines.title }).click();
  await expect(page.locator("#ask-lines img")).toBeVisible();
  await expect.poll(() => page.locator("#ask-lines img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await page.getByText(en.faq.items[2].title).click();
  await expect(page.getByText(en.faq.items[2].text)).toBeVisible();
});

test("asks no other server for anything, and says no errors", async ({ page }) => {
  const bad: string[] = [];
  page.on("request", (r) => !r.url().startsWith("http://127.0.0.1:4330/") && !r.url().startsWith("data:") && bad.push(r.url()));
  page.on("response", (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && bad.push(m.text()));
  page.on("pageerror", (e) => bad.push(e.message));
  for (const lang of LANGS) {
    await page.goto(lang === "en" ? "/windows/" : at(lang));
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.waitForLoadState("networkidle");
  }
  expect(bad).toEqual([]);
});

test("reads as a finished page without scripts", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto("http://127.0.0.1:4330/windows/pl/");
  await expect(page.getByRole("heading", { name: pl.faq.title })).toBeVisible();
  await expect(page.getByRole("link", { name: pl.hero.get }).first()).toHaveAttribute("href", /releases\/latest$/);
});

for (const lang of LANGS)
  test(`${lang}: nothing is cut off or pushed out, and everyone can read it`, async ({ page }) => {
    for (const colorScheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(at(lang));
      if (lang === "en") await page.waitForURL(/windows\/$/);
      await page.waitForTimeout(300);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    }
    for (const width of [320, 390, 768, 1024, 1440, 2560]) {
      await page.setViewportSize({ width, height: 800 });
      for (const pile of [1, 2, 0]) {
        await page.getByRole("tab").nth(pile).click();
        await expect(page.locator(".stage-in")).toHaveCount(1);
        const out = await page.evaluate(() => {
          const wide = document.documentElement.scrollWidth - innerWidth;
          const cut = [...document.querySelectorAll<HTMLElement>("h1, h2, h3, p, .btn, summary, dt, dd, .signal b")].filter((e) => e.offsetParent && !e.closest(".sr, .past-view") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent!.slice(0, 40));
          return { wide, cut };
        });
        expect(out, `${width} wide, pile ${pile}`).toEqual({ wide: 0, cut: [] });
      }
    }
  });
