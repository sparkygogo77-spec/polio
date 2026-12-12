/**
 * 🎨 TEXMAKE (J, 11 Dec 2026: "the background of my choice through right click wheel menu specture or texture creation"):
 * what a ground J makes is. A spectrum is colours along a line; a texture is a pattern (or his own 16 × 16 drawing) run
 * through his colours, as a tile that meets itself on every side. Only its recipe is kept, never a picture of it.
 * No React here, so the test reads it under Node; only `tileUrl` needs a browser (a canvas).
 */
export const PATTERNS = ["clouds", "marble", "stars", "cracks", "scales", "weave", "brushed", "stripes", "dots", "grain", "blocks", "draw"] as const;
export type Pattern = (typeof PATTERNS)[number];
export const SHAPES = ["across", "round", "sweep"] as const;
export type Shape = (typeof SHAPES)[number];

export interface Stop { c: string; at: number }
export interface SpectrumPaint { kind: "spectrum"; shape: Shape; angle: number; stops: Stop[]; dark: number }
export interface TexturePaint { kind: "texture"; pattern: Pattern; colors: string[]; size: number; seed: number; dark: number; /** 16 × 16 places in `colors`, row by row. */ draw?: string }
export type Paint = SpectrumPaint | TexturePaint;

export const PAD = 16;
export const MOST = 6;
export const SIZES = [1, 6] as const;
export const DARKS = [0, 0.9] as const;

export const SPECTRUMS: { name: string; stops: string[] }[] = [
  { name: "Nebula", stops: ["#1b0b4b", "#7a1fa2", "#e0408f", "#2a6cf0"] },
  { name: "Rainbow", stops: ["#ff2d55", "#ff9500", "#ffe600", "#22d36b", "#1e90ff", "#a044ff"] },
  { name: "Ember", stops: ["#1a0500", "#b3260a", "#ff8a1f", "#ffd36b"] },
  { name: "Aurora", stops: ["#04121f", "#0fa27a", "#5df2c0", "#5a4bff"] },
  { name: "Ocean", stops: ["#020b2d", "#0a4fb3", "#21c7e8"] },
  { name: "Dusk", stops: ["#12062e", "#5c2a9d", "#ff5f6d", "#ffc371"] },
];
export const spread = (cs: string[]): Stop[] => cs.map((c, i) => ({ c, at: cs.length < 2 ? 0 : i / (cs.length - 1) }));
export const FIRST_SPECTRUM: SpectrumPaint = { kind: "spectrum", shape: "across", angle: 90, stops: spread(SPECTRUMS[0]!.stops), dark: 0.4 };
export const FIRST_TEXTURE: TexturePaint = { kind: "texture", pattern: "clouds", colors: ["#0b1030", "#5a2bb8", "#21c7e8"], size: 4, seed: 1, dark: 0.35 };

/* ---------------------------------------------------------------- read back */
const HEX = /^#[0-9a-f]{6}$/i;
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

/** A kept paint read back, every field made good; null when it is not one. */
export function paintOf(raw: unknown): Paint | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const dark = num(v.dark, DARKS[0], DARKS[1], 0.35);
  if (v.kind === "spectrum" && Array.isArray(v.stops)) {
    const stops = (v.stops as Partial<Stop>[]).filter((s) => s && typeof s.c === "string" && HEX.test(s.c)).slice(0, MOST).map((s) => ({ c: s.c!.toLowerCase(), at: num(s.at, 0, 1, 0) }));
    if (stops.length < 2) return null;
    return { kind: "spectrum", shape: SHAPES.includes(v.shape as Shape) ? (v.shape as Shape) : "across", angle: num(v.angle, 0, 360, 90), stops, dark };
  }
  if (v.kind === "texture" && Array.isArray(v.colors) && PATTERNS.includes(v.pattern as Pattern)) {
    const colors = (v.colors as unknown[]).filter((c): c is string => typeof c === "string" && HEX.test(c)).slice(0, MOST).map((c) => c.toLowerCase());
    if (colors.length < 2) return null;
    const out: TexturePaint = { kind: "texture", pattern: v.pattern as Pattern, colors, size: Math.round(num(v.size, SIZES[0], SIZES[1], 4)), seed: Math.round(num(v.seed, 0, 1e6, 1)), dark };
    if (typeof v.draw === "string" && v.draw.length === PAD * PAD && /^[0-5]+$/.test(v.draw)) out.draw = v.draw.replace(/\d/g, (d) => String(Math.min(colors.length - 1, Number(d))));
    if (out.pattern === "draw" && !out.draw) out.draw = "0".repeat(PAD * PAD);
    return out;
  }
  return null;
}

/* ------------------------------------------------------------------ colours */
export type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dim = (hex: string, dark: number): Rgb => mix(rgb(hex), [0, 0, 0], dark);
/** The colour `t` (0 to 1) of the way through a list. */
export function ramp(list: Rgb[], t: number): Rgb {
  const x = Math.min(1, Math.max(0, t)) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x));
  return mix(list[i]!, list[i + 1]!, x - i);
}
const rgba = (c: Rgb, a: number) => `rgba(${c.map(Math.round).join(", ")}, ${+a.toFixed(3)})`;

/** The stops in the order they stand on the bar. */
export const inOrder = (stops: Stop[]): Stop[] => [...stops].sort((a, b) => a.at - b.at);
/** The colour the bar shows at `at`. */
export function colourAt(stops: Stop[], at: number): string {
  const s = inOrder(stops), after = s.findIndex((x) => x.at >= at);
  const c = after === 0 ? rgb(s[0]!.c) : after < 0 ? rgb(s[s.length - 1]!.c) : mix(rgb(s[after - 1]!.c), rgb(s[after]!.c), (at - s[after - 1]!.at) / (s[after]!.at - s[after - 1]!.at || 1));
  return "#" + c.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
}

export function spectrumCss(p: SpectrumPaint, solid = 1): string {
  const s = inOrder(p.stops), list = s.map((x) => `${rgba(dim(x.c, p.dark), solid)} ${Math.round(x.at * 100)}%`);
  if (p.shape === "round") return `radial-gradient(ellipse at 50% 50%, ${list.join(", ")})`;
  /* A sweep goes round once and comes back to its first colour, so no seam shows. */
  if (p.shape === "sweep") return `conic-gradient(from ${Math.round(p.angle)}deg at 50% 50%, ${s.map((x) => `${rgba(dim(x.c, p.dark), solid)} ${Math.round(x.at * 85)}%`).join(", ")}, ${rgba(dim(s[0]!.c, p.dark), solid)} 100%)`;
  return `linear-gradient(${Math.round(p.angle)}deg, ${list.join(", ")})`;
}

/* ----------------------------------------------------------------- patterns */
/** 0 to 1 for a whole place, the same every time. */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(seed + 1, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const wrap = (n: number, m: number) => ((n % m) + m) % m;
const ease = (t: number) => t * t * (3 - 2 * t);
/** Soft noise on a grid of nx × ny that meets itself at the tile's edges. */
function noise(u: number, v: number, nx: number, ny: number, seed: number): number {
  const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), fx = ease(x - i), fy = ease(y - j);
  const at = (a: number, b: number) => hash(wrap(a, nx), wrap(b, ny), seed);
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fx, low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
  return top + (low - top) * fy;
}
const fog = (u: number, v: number, seed: number) => noise(u, v, 3, 3, seed) * 0.5 + noise(u, v, 6, 6, seed + 1) * 0.27 + noise(u, v, 12, 12, seed + 2) * 0.15 + noise(u, v, 24, 24, seed + 3) * 0.08;
const stretch = (t: number, lo: number, hi: number) => Math.min(1, Math.max(0, (t - lo) / (hi - lo)));

/** How far through the colours the tile is at (u, v), both 0 to 1. `draw` is not here: it names its colours itself. */
export function patternAt(pattern: Pattern, u: number, v: number, seed: number): number {
  switch (pattern) {
    case "clouds": return stretch(fog(u, v, seed), 0.25, 0.75);
    case "marble": return 0.5 + 0.5 * Math.sin(2 * Math.PI * (u + 2 * v) + fog(u, v, seed) * 14);
    case "stars": {
      const n = 14, i = Math.floor(u * n), j = Math.floor(v * n), h = hash(i, j, seed);
      const back = stretch(fog(u, v, seed + 9), 0.35, 0.8) * 0.5;
      if (h < 0.7) return back;
      const cx = 0.25 + 0.5 * hash(i, j, seed + 5), cy = 0.25 + 0.5 * hash(i, j, seed + 6), d = Math.hypot(u * n - i - cx, v * n - j - cy);
      return Math.max(back, 1 - d / (0.08 + (h - 0.7) * 0.5));
    }
    case "cracks": {
      const n = 5, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y);
      let a = 9, b = 9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const gx = wrap(i + di, n), gy = wrap(j + dj, n);
        const d = Math.hypot(i + di + hash(gx, gy, seed) - x, j + dj + hash(gx, gy, seed + 7) - y);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      return 1 - stretch(b - a, 0.02, 0.22);
    }
    case "scales": {
      const n = 6, y = v * n * 2;
      /* The row below lies over the one above: the first round piece that covers this place wins. */
      for (let j = Math.floor(y) + 1; j >= Math.floor(y) - 1; j--) {
        const shift = wrap(j, 2) / 2, x = u * n + shift, cx = Math.floor(x) + 0.5, d = Math.hypot(x - cx, (y - j) / 2) / 0.56;
        if (y >= j && d <= 1) return ease(d);
      }
      return 1;
    }
    case "weave": {
      const n = 8, x = u * n, y = v * n, over = wrap(Math.floor(x) + Math.floor(y), 2) === 0;
      const along = over ? x - Math.floor(x) : y - Math.floor(y), side = over ? y - Math.floor(y) : x - Math.floor(x);
      return Math.sin(Math.PI * side) * (0.45 + 0.55 * Math.sin(Math.PI * along));
    }
    case "brushed": return noise(u, v, 3, 64, seed) * 0.7 + noise(u, v, 8, 32, seed + 1) * 0.3;
    case "stripes": { const t = wrap((u + v) * 6, 1); return stretch(Math.abs(t - 0.5), 0.2, 0.3); }
    case "dots": { const n = 6, d = Math.hypot(wrap(u * n, 1) - 0.5, wrap(v * n, 1) - 0.5); return 1 - stretch(d, 0.22, 0.32); }
    case "grain": return hash(Math.floor(u * 64), Math.floor(v * 64), seed);
    case "blocks": { const i = Math.floor(u * PAD), j = Math.floor(v * PAD); return Math.round((hash(i, j, seed) * 0.55 + noise((i + 0.5) / PAD, (j + 0.5) / PAD, 4, 4, seed + 3) * 0.45) * 4) / 4; }
    case "draw": return 0;
  }
}

/** The pattern set down on the 16 × 16 pad, so a drawing can start from it. */
export function toPad(p: TexturePaint): string {
  if (p.draw && p.pattern === "draw") return p.draw;
  let out = "";
  for (let j = 0; j < PAD; j++) for (let i = 0; i < PAD; i++) out += Math.round(patternAt(p.pattern, (i + 0.5) / PAD, (j + 0.5) / PAD, p.seed) * (p.colors.length - 1));
  /* A fine pattern (Weave) can land on one colour at every square: start from blocks instead of a flat tile. */
  return /^(\d)\1*$/.test(out) && p.pattern !== "blocks" ? toPad({ ...p, pattern: "blocks" }) : out;
}

/** How many screen dots a tile is across. */
export const tileSide = (p: TexturePaint) => 64 * p.size;
/** The tile's dots, RGBA, `n` across. */
export function tileDots(p: TexturePaint, n = tileSide(p), solid = 1): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(n * n * 4), list = p.colors.map((c) => dim(c, p.dark)), a = Math.round(solid * 255);
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) {
    const u = (x + 0.5) / n, v = (y + 0.5) / n;
    const c = p.pattern === "draw" ? list[Number(p.draw?.[Math.floor(v * PAD) * PAD + Math.floor(u * PAD)] ?? 0)] ?? list[0]! : ramp(list, patternAt(p.pattern, u, v, p.seed));
    out[k] = c[0]; out[k + 1] = c[1]; out[k + 2] = c[2]; out[k + 3] = a;
  }
  return out;
}

const made = new Map<string, string>();
/** The tile as a picture address; null where there is no canvas (the server, the test). */
export function tileUrl(p: TexturePaint, solid = 1, n = tileSide(p)): string | null {
  if (typeof document === "undefined") return null;
  const key = `${n}|${solid}|${JSON.stringify(p)}`, had = made.get(key);
  if (had) return had;
  const cv = document.createElement("canvas");
  cv.width = cv.height = n;
  const g = cv.getContext("2d");
  if (!g) return null;
  g.putImageData(new ImageData(tileDots(p, n, solid), n, n), 0, 0);
  const url = cv.toDataURL("image/png");
  if (made.size >= 60) made.delete(made.keys().next().value!);
  made.set(key, url);
  return url;
}

/** A paint as one CSS `background`; null when it cannot be drawn here. `n` draws a texture's tile that small (a thumbnail). */
export function paintCss(p: Paint, solid = 1, n?: number): string | null {
  if (solid <= 0) return "transparent";
  if (p.kind === "spectrum") return spectrumCss(p, solid);
  const url = tileUrl(p, solid, n);
  return url ? `url("${url}") 0 0 repeat` : null;
}
