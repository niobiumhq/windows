import type { Beat } from "./types";
import { locale, t as tr, tn } from "./i18n";

/**
 * The build film: a niobium crystal that grows with the project. Every frame is
 * a pure function of time, so scrubbing, playing and exporting all agree.
 */
const W = 1920;
const H = 1080;
const TAU = Math.PI * 2;

/** The night palette of tokens.css. A canvas can't read tokens, so this is their copy. */
const NIGHT = { bg: "#0b0f14", ink: "#f2f4f7", soft: "#bac1ca", quiet: "#929aa5", line: "#3a424d", fell: "#4b535f", ice: "#73cbf5", deep: "#17618a", light: "#c5ebff" };

type Node = { b: Beat; x: number; y: number; px: number; py: number; side: number; r: number; at: number; spin: number };
export type Film = { nodes: Node[]; path: [number, number][]; seconds: number; box: [number, number, number, number]; name: string; about: string; stats: string[]; from: string; to: string };

const noise = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
/** A spring that overshoots a little, as a formula of time. */
const spring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-6.5 * t) * Math.cos(9 * t));

const INTRO = 2.2;
const OUTRO = 5;

export function buildFilm(beats: Beat[], name: string, about: string): Film {
  // A long history keeps every decision and samples the rest.
  const max = 70;
  let list = beats;
  if (list.length > max) {
    const step = list.length / max;
    list = list.filter((b, i) => b.kind === "decision" || Math.floor(i / step) !== Math.floor((i - 1) / step)).slice(-max * 1.4);
  }
  const per = clamp(24 / Math.max(list.length, 1), 0.3, 1.7);
  let x = 0;
  let y = 0;
  let a = -Math.PI / 2;
  const path: [number, number][] = [[0, 0]];
  const nodes: Node[] = [];
  let side = 1;
  list.forEach((b, i) => {
    const n = noise(b.id);
    if (b.kind === "decision") a += (n > 0.5 ? 1 : -1) * (0.55 + n * 0.3) - (a + Math.PI / 2) * 0.6;
    else a += (n - 0.5) * 0.35 - (a + Math.PI / 2) * 0.12;
    x += Math.cos(a) * 125;
    y += Math.sin(a) * 125;
    path.push([x, y]);
    const r = b.kind === "decision" ? 25 : { S: 34, M: 47, L: 64 }[b.size] ?? 42;
    const reach = b.kind === "decision" ? 0 : 92 + r + n * 40;
    side = -side;
    nodes.push({ b, x: x + Math.cos(a + (side * Math.PI) / 2) * reach, y: y + Math.sin(a + (side * Math.PI) / 2) * reach, px: x, py: y, side, r, at: INTRO + i * per, spin: n * TAU });
  });
  const xs = nodes.flatMap((n) => [n.x - n.r, n.x + n.r]).concat(0);
  const ys = nodes.flatMap((n) => [n.y - n.r, n.y + n.r]).concat(0);
  const count = (f: (b: Beat) => boolean) => beats.filter(f).length;
  const p = (n: number, one: string, many: string) => (n ? tn(n, one, many) : "");
  const day = (s?: string) => (s ? new Date(s).toLocaleDateString(locale(), { month: "long", day: "numeric", year: "numeric" }) : "");
  return {
    nodes,
    path,
    seconds: INTRO + list.length * per + OUTRO,
    box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    name,
    about,
    stats: [p(count((b) => b.kind === "change" && b.status !== "undone"), "{n} change", "{n} changes"), p(count((b) => b.kind === "decision"), "{n} decision", "{n} decisions"), p(count((b) => b.kind === "attempt"), "{n} lesson", "{n} lessons"), p(new Set(beats.map((b) => b.agent).filter(Boolean)).size, "{n} agent", "{n} agents")].filter(Boolean),
    from: day(beats[0]?.at),
    to: day(beats.at(-1)?.at),
  };
}

const FONT = '"Inter Variable", "Segoe UI Variable Display", "Segoe UI", sans-serif';

function hex(c: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number) {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = turn + (i * TAU) / 6;
    c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
}

export function drawFilm(c: CanvasRenderingContext2D, f: Film, t: number, titles: boolean) {
  const s = c.canvas.width / W;
  c.setTransform(s, 0, 0, s, 0, 0);
  c.fillStyle = NIGHT.bg;
  c.fillRect(0, 0, W, H);

  const outAt = f.seconds - OUTRO;
  const out = smooth((t - outAt) / 2.4);
  const idx = f.nodes.findLastIndex((n) => n.at <= t);
  const cur = f.nodes[Math.max(idx, 0)];
  const nxt = f.nodes[Math.min(idx + 1, f.nodes.length - 1)];

  // The camera glides between turning points, then steps back for the whole.
  let [cx, cy] = [0, 0];
  if (cur) {
    const k = idx < 0 ? 0 : ease((t - cur.at) / Math.max(nxt.at - cur.at, 0.6));
    const prev = f.nodes[Math.max(idx - 1, 0)];
    cx = prev.px + (cur.px - prev.px) * k;
    cy = prev.py + (cur.py - prev.py) * k;
  }
  const [x0, y0, x1, y1] = f.box;
  const fit = Math.min(1.25, (W * 0.44) / Math.max(x1 - x0, 1), (H * 0.8) / Math.max(y1 - y0, 1));
  const zoom = 1.32 + (fit - 1.32) * out;
  const mx = cx + ((x0 + x1) / 2 - cx) * out;
  const my = cy + ((y0 + y1) / 2 - cy) * out;
  // One light, right behind what is being built. It widens for the whole.
  const glow = c.createRadialGradient(W * (0.62 + 0.08 * out), H * 0.48, 0, W * (0.62 + 0.08 * out), H * 0.48, W * (0.36 + 0.12 * out));
  glow.addColorStop(0, "rgba(115,203,245,.2)");
  glow.addColorStop(1, "rgba(115,203,245,0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W * (0.6 + 0.1 * out), H * (0.52 - 0.02 * out));
  c.scale(zoom, zoom);
  c.translate(-mx, -my);

  // The stem, drawn up to this moment.
  const grown = idx + 1;
  if (idx >= 0) {
    const g = c.createLinearGradient(0, y1, 0, y0);
    g.addColorStop(0, NIGHT.deep);
    g.addColorStop(1, NIGHT.light);
    c.strokeStyle = g;
    c.lineWidth = 8;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.moveTo(...f.path[0]);
    for (let i = 1; i <= grown; i++) {
      const k = i === grown ? ease((t - f.nodes[i - 1].at) / 0.45) : 1;
      const [ax, ay] = f.path[i - 1];
      const [bx, by] = f.path[i];
      c.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k);
    }
    c.stroke();
  }

  f.nodes.forEach((n, i) => {
    const age = t - n.at;
    if (age < 0) return;
    const dead = n.b.kind === "attempt" || n.b.status === "undone" || n.b.status === "failed";
    const fade = dead ? smooth((age - 0.7) / 1.3) : 0;
    const drop = fade * 46;
    const k = spring(age - 0.12);
    const [nx, ny] = [n.px + (n.x - n.px) * clamp(ease((age - 0.05) / 0.4)), n.py + (n.y - n.py) * clamp(ease((age - 0.05) / 0.4)) + drop];
    // What was built long ago stands further back, until the camera shows everything.
    const far = 1 - 0.6 * smooth((idx - i - 2) / 8) * (1 - out);
    c.globalAlpha = (1 - fade * 0.62) * far;
    if (n.b.kind === "decision") {
      // A turning point.
      const ring = 1 - clamp(age / 1.1);
      c.fillStyle = NIGHT.ink;
      c.beginPath();
      c.arc(n.px, n.py, n.r * 0.62 * Math.max(k, 0), 0, TAU);
      c.fill();
      c.lineWidth = 5;
      c.strokeStyle = NIGHT.ink;
      c.beginPath();
      c.arc(n.px, n.py, n.r * Math.max(k, 0), 0, TAU);
      c.stroke();
      if (ring > 0) {
        c.globalAlpha = ring * 0.6;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(n.px, n.py, n.r + (1 - ring) * 90, 0, TAU);
        c.stroke();
      }
      c.globalAlpha = 1;
      return;
    }
    c.strokeStyle = dead ? NIGHT.fell : NIGHT.line;
    c.lineWidth = 5;
    c.setLineDash(dead && fade > 0.4 ? [3, 13] : []);
    c.beginPath();
    c.moveTo(n.px, n.py);
    c.quadraticCurveTo((n.px + nx) / 2, (n.py + ny) / 2 + 20 + drop, nx, ny);
    c.stroke();
    c.setLineDash([]);
    const [hi, lo] = dead && fade > 0.5 ? [NIGHT.fell, NIGHT.line] : [i % 2 ? NIGHT.light : NIGHT.ice, NIGHT.deep];
    const r = n.r * Math.max(k, 0);
    if (r > 0.5) {
      const turn = n.spin + 0.12 * Math.sin(t * 0.7 + i);
      const g = c.createLinearGradient(nx - r, ny - r, nx + r, ny + r);
      g.addColorStop(0, hi);
      g.addColorStop(1, lo);
      c.fillStyle = g;
      c.lineJoin = "round";
      hex(c, nx, ny, r, turn);
      c.fill();
      c.strokeStyle = lo;
      c.lineWidth = 6;
      c.stroke();
      // Facets catch the light.
      c.globalAlpha *= 0.3;
      c.strokeStyle = NIGHT.ink;
      c.lineWidth = 2.5;
      c.beginPath();
      for (let q = 0; q < 3; q++) {
        const a = turn + (q * TAU) / 3;
        c.moveTo(nx, ny);
        c.lineTo(nx + Math.cos(a) * r, ny + Math.sin(a) * r);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  });
  c.restore();

  // A soft shade keeps the words readable over the crystal.
  const shade = c.createLinearGradient(0, 0, W * 0.55, 0);
  shade.addColorStop(0, "rgba(11,15,20,.94)");
  shade.addColorStop(0.55, "rgba(11,15,20,.62)");
  shade.addColorStop(1, "rgba(11,15,20,0)");
  c.fillStyle = shade;
  c.fillRect(0, 0, W * 0.55, H);

  const say = (text: string, x: number, y: number, size: number, weight: number, color: string, alpha: number, max = W * 0.38, lines = 3) => {
    if (alpha <= 0) return y;
    c.globalAlpha = clamp(alpha);
    c.fillStyle = color;
    c.font = `${weight} ${size}px ${FONT}`;
    c.letterSpacing = `${-size * 0.022}px`;
    let line = "";
    const all: string[] = [];
    for (const w of text.split(" ")) {
      if (line && c.measureText(`${line} ${w}`).width > max) {
        all.push(line);
        line = w;
      } else line = line ? `${line} ${w}` : w;
    }
    all.push(line);
    const shown = all.slice(0, lines);
    if (all.length > lines) shown[lines - 1] += "…";
    shown.forEach((l, i) => c.fillText(l, x, y + i * size * 1.16));
    c.globalAlpha = 1;
    return y + shown.length * size * 1.16;
  };

  // Opening.
  const intro = 1 - smooth((t - INTRO + 0.35) / 0.5);
  const inn = ease(t / 0.8);
  if (intro > 0) {
    const y = say(f.name, 130, H / 2 - 10 + (1 - inn) * 30, 104, 700, NIGHT.ink, inn * intro, W * 0.7, 2);
    say(f.about, 134, y - 30, 38, 450, NIGHT.soft, ease((t - 0.3) / 0.8) * intro, W * 0.55, 2);
  }
  // What is happening now.
  if (idx >= 0 && out < 1) {
    const age = t - cur.at;
    const k = ease(age / 0.32) * (1 - out);
    const built = cur.b.kind !== "decision" && cur.b.kind !== "attempt" && cur.b.status !== "undone" && cur.b.status !== "failed";
    const kind = cur.b.kind === "decision" ? tr("Decided") : cur.b.kind === "attempt" ? tr("Didn't work") : cur.b.status === "undone" ? tr("Tried, then undone") : cur.b.status === "failed" ? tr("Sent back") : tr("Built");
    const color = cur.b.kind === "decision" ? NIGHT.ink : built ? NIGHT.ice : NIGHT.quiet;
    const day = new Date(cur.b.at).toLocaleDateString(locale(), { month: "long", day: "numeric" });
    say(kind, 130, H / 2 - 46, 34, 620, color, k);
    if (titles) say(cur.b.title, 130, H / 2 + 26 + (1 - ease(age / 0.32)) * 22, 60, 680, NIGHT.ink, k, W * 0.36, 4);
    say(day, 130, H - 110, 30, 500, NIGHT.quiet, 1 - out, 700, 1);
  }
  // The whole thing.
  if (out > 0.3) {
    const a = ease((t - outAt - 1.1) / 0.9);
    let y = say(f.name, 130, H / 2 - 120 + (1 - a) * 26, 92, 700, NIGHT.ink, a, W * 0.42, 2);
    y = say(f.stats.join(", "), 134, y + 4, 40, 520, NIGHT.soft, ease((t - outAt - 1.4) / 0.9), W * 0.4, 2);
    say(f.from === f.to ? f.from : tr("{from} to {to}", { from: f.from, to: f.to }), 134, y + 14, 30, 450, NIGHT.quiet, ease((t - outAt - 1.6) / 0.9), W * 0.4, 2);
    say(tr("Made with Niobium"), 130, H - 110, 28, 520, NIGHT.quiet, ease((t - outAt - 2) / 0.9), 700, 1);
  }
}

export function filmFormat(): { mime: string; ext: string } | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const [mime, ext] of [
    ["video/mp4;codecs=avc1.640028", "mp4"],
    ["video/mp4;codecs=avc1.42E01F", "mp4"],
    ["video/webm;codecs=vp9", "webm"],
    ["video/webm", "webm"],
  ])
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  return null;
}
