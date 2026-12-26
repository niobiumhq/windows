/**
 * Glass that bends what lies behind it. A map tells the browser how far to look
 * aside for every pixel: not at all in the middle, more and more towards the
 * rim, like the edge of a thick lens. Browsers that can't do it keep plain blur.
 */
const BEZEL = 15;
const BEND = 46;
const NS = "http://www.w3.org/2000/svg";
const made = new Map<string, string>();
let defs: SVGSVGElement | null = null;

function lens(w: number, h: number, r: number): string {
  const key = `lens-${w}-${h}-${r}`;
  if (made.has(key)) return key;
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  const g = c.getContext("2d")!;
  const px = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // From the nearest point of the inner "bone" of the rounded box outwards.
      const dx = x + 0.5 - Math.min(Math.max(x + 0.5, r), w - r);
      const dy = y + 0.5 - Math.min(Math.max(y + 0.5, r), h - r);
      const far = Math.hypot(dx, dy) || 1;
      const rim = Math.max(0, 1 - Math.max(0, r - far) / BEZEL);
      const pull = rim * rim * 127;
      const i = (y * w + x) * 4;
      px.data[i] = 128 - (dx / far) * pull;
      px.data[i + 1] = 128 - (dy / far) * pull;
      px.data[i + 2] = 128;
      px.data[i + 3] = 255;
    }
  g.putImageData(px, 0, 0);
  if (!defs) {
    defs = document.createElementNS(NS, "svg");
    defs.setAttribute("width", "0");
    defs.setAttribute("height", "0");
    defs.setAttribute("aria-hidden", "true");
    defs.style.position = "absolute";
    document.body.append(defs);
  }
  defs.insertAdjacentHTML("beforeend", `<filter id="${key}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="${BEND}" xChannelSelector="R" yChannelSelector="G"/></filter>`);
  made.set(key, key);
  if (made.size > 24) {
    const old = made.keys().next().value!;
    made.delete(old);
    document.getElementById(old)?.remove();
  }
  return key;
}

/** Gives every glass bar its own lens, and a new one when its size changes. */
export function bendGlass(): () => void {
  if (!CSS.supports("backdrop-filter", "url(#a) blur(1px)") || matchMedia("(prefers-reduced-transparency: reduce)").matches) return () => {};
  const size = new ResizeObserver((list) => {
    for (const { target } of list) {
      const el = target as HTMLElement;
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      // Only bars. A large sheet of bent glass would be hard to read through.
      if (!w || !h || h > 80) el.style.removeProperty("--lens");
      else el.style.setProperty("--lens", `url(#${lens(w, h, Math.floor(Math.min(h, w) / 2))})`);
    }
  });
  const seen = new WeakSet<Element>();
  const find = () => document.querySelectorAll(".glass").forEach((el) => !seen.has(el) && (seen.add(el), size.observe(el)));
  const more = new MutationObserver(find);
  more.observe(document.body, { childList: true, subtree: true });
  find();
  return () => (more.disconnect(), size.disconnect());
}
