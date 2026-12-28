import type { Page } from "@playwright/test";

/**
 * What a person would call a broken layout: something off the side of the window,
 * text cut in half, or a button lying under something else.
 */
export async function layoutProblems(page: Page): Promise<string[]> {
  await page.waitForTimeout(450);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity));
  return page.evaluate(() => {
    const out: string[] = [];
    const wide = document.documentElement.scrollWidth - innerWidth;
    if (wide > 1) out.push(`the page scrolls sideways by ${wide}px`);
    // Only the top window counts when something is open over the page.
    const open = [...document.querySelectorAll("[aria-modal]")].at(-1) ?? document.body;
    const name = (e: Element) => `${e.tagName.toLowerCase()}.${String(e.getAttribute("class")).split(" ")[0]} "${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40)}"`;
    const shown = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    /** Inside something that scrolls, being out of sight is normal. */
    const scrolls = (e: Element, axis: "X" | "Y") => {
      for (let p = e.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p)[`overflow${axis}`];
        if (s === "auto" || s === "scroll") return true;
      }
      return false;
    };
    for (const e of open.querySelectorAll("button, a, input, select, textarea, h1, h2, h3, p, li")) {
      // The film moves on its own, and hidden or decorative parts are not for the person.
      if (!shown(e) || e.closest(".film, [inert], [aria-hidden=true]")) continue;
      const r = e.getBoundingClientRect();
      if ((r.right > innerWidth + 1 || r.left < -1) && !scrolls(e, "X")) out.push(`off the side: ${name(e)}`);
      if (!e.matches("button, h1, h2, h3")) continue;
      // The words themselves are measured: a row may reach past its box for a hover colour.
      const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      for (let text = walk.nextNode(); text; text = walk.nextNode()) {
        if (!text.textContent!.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(text);
        const words = range.getBoundingClientRect();
        // A screen reader text is one pixel wide on purpose.
        if (words.width < 1 || text.parentElement!.clientWidth === 1) continue;
        let box: Element = text.parentElement!;
        let clips = false;
        for (; box !== e; box = box.parentElement!) if ((clips = /hidden|clip|auto|scroll/.test(getComputedStyle(box).overflow))) break;
        const style = getComputedStyle(box);
        // Three dots at the end, or a fixed number of lines, say there is more.
        if (style.textOverflow === "ellipsis" || style.getPropertyValue("-webkit-line-clamp") !== "none") continue;
        const edge = box.getBoundingClientRect();
        // Big numbers have tightly set letters, which reach a little past their box.
        const slack = Math.max(1.5, parseFloat(getComputedStyle(text.parentElement!).fontSize) * 0.08);
        if (words.right > edge.right + slack || words.left < edge.left - slack) out.push(`text ${clips ? "is cut" : "sticks out"}: ${name(e)}`);
        else if (clips && words.bottom > edge.bottom + 2) out.push(`text is cut at the bottom: ${name(e)}`);
      }
    }
    for (const e of open.querySelectorAll("button:not(:disabled), a[href], input, select, textarea")) {
      if (!shown(e)) continue;
      const r = e.getBoundingClientRect();
      const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
      const top = document.elementFromPoint(x, y);
      if (!top || e.contains(top) || top.contains(e) || scrolls(e, "Y") || scrolls(e, "X")) continue;
      // A styled label drawn over its own control is how that control is meant to look.
      if (top.closest("label")?.contains(e)) continue;
      out.push(`covered: ${name(e)} lies under ${name(top)}`);
    }
    return [...new Set(out)].slice(0, 8);
  });
}
