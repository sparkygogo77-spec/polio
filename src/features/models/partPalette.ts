/**
 * 🚀 RENDERFIX (J, 1 Dec 2026, on crab3r2_stilt's mottled brown/green leg: "I'm having a hard time separating the colour
 * other than the one I can actually change here"): a part's own colours, read from what it is painted with.
 *
 * J's models are painted per vertex (one shared material, COLOR_0), so the material's colour tints the whole model and
 * the mottling stays one block. This finds the few colours a part is made of (a swatch each) and which vertex belongs
 * to which, so each can be changed on its own. Pure: colours in sRGB, 0..1, three numbers per vertex.
 */

export interface PartPalette {
  /** Each colour's mean, sRGB 0..1, biggest share first. */
  centres: [number, number, number][];
  /** How much of the part each colour paints (0..1). */
  share: number[];
  /** Which colour each vertex belongs to (index into centres). */
  assign: Uint8Array;
}

const LEVELS = 16;
/** Two shades closer than this (sRGB distance) are one colour: the mottling's two tones stay apart, a gradient's steps join. */
const NEAR = 0.16;
const MAX = 8;
/** A colour painting less than this share of the part folds into its nearest (specks are not swatches). */
const SPECK = 0.015;

const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

export function partPalette(rgb: ArrayLike<number>): PartPalette {
  const n = Math.floor(rgb.length / 3);
  if (!n) return { centres: [], share: [], assign: new Uint8Array(0) };
  /* 1. A histogram on a 16-level grid: every bucket's mean and count. */
  const buckets = new Map<number, { s: [number, number, number]; c: number }>();
  const q = (v: number) => Math.min(LEVELS - 1, Math.max(0, Math.floor(v * LEVELS)));
  for (let i = 0; i < n; i++) {
    const r = rgb[i * 3]!, g = rgb[i * 3 + 1]!, b = rgb[i * 3 + 2]!;
    const k = (q(r) * LEVELS + q(g)) * LEVELS + q(b);
    const e = buckets.get(k);
    if (e) { e.s[0] += r; e.s[1] += g; e.s[2] += b; e.c++; } else buckets.set(k, { s: [r, g, b], c: 1 });
  }
  /* 2. Biggest buckets first, each joins the colour it is near or starts one (at most MAX). */
  const sorted = [...buckets.values()].sort((a, b) => b.c - a.c);
  const groups: { s: [number, number, number]; c: number; seed: [number, number, number] }[] = [];
  for (const e of sorted) {
    const m: [number, number, number] = [e.s[0] / e.c, e.s[1] / e.c, e.s[2] / e.c];
    let best = -1, bd = Infinity;
    for (let j = 0; j < groups.length; j++) { const d = dist(m, groups[j]!.seed); if (d < bd) { bd = d; best = j; } }
    if (best >= 0 && (bd < NEAR || groups.length >= MAX)) { const gr = groups[best]!; gr.s[0] += e.s[0]; gr.s[1] += e.s[1]; gr.s[2] += e.s[2]; gr.c += e.c; }
    else groups.push({ s: [...e.s], c: e.c, seed: m });
  }
  /* 3. Specks fold into their nearest colour. */
  let kept = groups.filter((g) => g.c / n >= SPECK);
  if (!kept.length) kept = [groups[0]!];
  const centres = kept.map((g) => [g.s[0] / g.c, g.s[1] / g.c, g.s[2] / g.c] as [number, number, number]);
  /* 4. Every vertex to its nearest colour; shares and means from that. */
  const assign = new Uint8Array(n);
  const sums = centres.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < n; i++) {
    const v = [rgb[i * 3]!, rgb[i * 3 + 1]!, rgb[i * 3 + 2]!];
    let best = 0, bd = Infinity;
    for (let j = 0; j < centres.length; j++) { const d = dist(v, centres[j]!); if (d < bd) { bd = d; best = j; } }
    assign[i] = best;
    const s = sums[best]!; s[0]! += v[0]!; s[1]! += v[1]!; s[2]! += v[2]!; s[3]!++;
  }
  const order = sums.map((s, j) => j).filter((j) => sums[j]![3]! > 0).sort((a, b) => sums[b]![3]! - sums[a]![3]!);
  const remap = new Uint8Array(centres.length);
  order.forEach((j, k) => { remap[j] = k; });
  for (let i = 0; i < n; i++) assign[i] = remap[assign[i]!]!;
  return {
    centres: order.map((j) => { const s = sums[j]!; return [s[0]! / s[3]!, s[1]! / s[3]!, s[2]! / s[3]!] as [number, number, number]; }),
    share: order.map((j) => sums[j]![3]! / n),
    assign,
  };
}

/** `#rrggbb` from sRGB 0..1. */
export function hexOf(c: readonly number[]): string {
  return `#${c.slice(0, 3).map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("")}`;
}
/** sRGB 0..1 from `#rrggbb`. */
export function rgbOf(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}

/** The key a part's colour is kept under (beside whole-material keys): the part and the colour it was. */
export const partKey = (mesh: string, was: string) => `${mesh}|${was}`;
export const isPartKey = (k: string) => k.includes("|");
