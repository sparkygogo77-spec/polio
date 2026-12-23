/**
 * 🎭 DOOMCOWL (J, notes 2894, 2896, 2997: "the cube is interfering with the hood"): the hood cut again so it hangs clear of
 * his head all round, with the whole faceplate inside its shadow; a riveted band across the brow; and the pleated straps
 * that carry the cape from the two medallions over his shoulders. Little blocks, like the rest of him. Plain sums, no
 * imports but the bones: the live stage and the checks build the same thing. Units are skin pixels.
 */
import type { V3 } from "./rig.ts";

type Tint = "green" | "hem" | "inner" | "steel" | "rivet" | "seam";
const hex = (s: string) => s.split(" ").map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as V3);
const GREEN = hex("0a1c10 102a18 173a21 1f4c2b 296037 367545 4a8d57 65a66f"), STEEL = hex("384450 4f5d6a 697885 8794a0 a8b4be cbd5db eef4f6");
const RAMP: Record<Tint, V3[]> = { green: GREEN, hem: GREEN, inner: hex("030504 060907 0a100c 0f1812"), steel: STEEL, rivet: STEEL, seam: hex("171d25 252e38 384450") };
const BASE: Record<Tint, number> = { green: 0.66, hem: 0.8, inner: 0.4, steel: 0.62, rivet: 0.95, seam: 0.3 };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), ramp = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const hash = (x: number, y: number, z: number) => { const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return n - Math.floor(n); };

/* ---- the hood's shape ---- */
/** How far forward the brim comes at a height: past the nose and the brow, so the steel sits in shadow. */
export const brim = (y: number, x = 0) => 6.7 + clamp((y - 24) * 0.09, 0, 0.7) + Math.max(0, 1 - Math.abs(x) / 3.4) * ramp((y - 31) / 4) * 0.8;
/** 0 in the middle of the hollow, 1 at its wall. `wall` pushes the wall out (0 the lining, 1.2 the outside). */
const hollow = (x: number, y: number, z: number, wall: number) => {
  const flare = Math.max(0, z - 2.5) * 0.12, fall = Math.max(0, 27 - y) * 0.16; // opens toward the face, spreads on his shoulders
  const w = 4.85 + flare + fall + wall, back = 5.65 + fall * 0.4 + wall, up = 5.95 + flare * 0.8 + wall + Math.max(0, 1 - Math.abs(x) / 3) * ramp((z + 1) / 8) * 1.1, yc = 28.2;
  const plan = (Math.abs(x) / w) ** 3.2 + (z < 0 ? (-z / back) ** 3.2 : 0);
  return (plan + (y > yc ? ((y - yc) / up) ** 3.2 : 0)) ** (1 / 3.2);
};
/** The room his head has: true where the hood leaves air. The checks hold his head and mask against it. */
export const roomy = (v: V3) => hollow(v[0], v[1], v[2], 0) < 1;
/** The lowest cloth: above the medallions in front, on the shoulders at the sides, over the cape's top edge behind. */
const foot = (x: number, z: number) => (z > 2 ? 24 : z > -2 ? 23.5 : 22.5);
/** Three broad folds a side, running from the brow back and down. */
const fold = (x: number, y: number, z: number) => Math.sin((y * 0.75 + z * 0.62) * 1.25 + Math.sin(z * 0.5) * 0.8) * 0.5 + Math.sin(x * 1.5) * 0.5 * ramp((-z - 3) / 3);
function hood(x: number, y: number, z: number): Tint | 0 {
  const front = brim(y, x); if (z > front || y < foot(x, z)) return 0;
  const crease = z < front - 1.4 ? fold(x, y, z) * 0.24 : 0;
  if (hollow(x, y, z, 1.25 + crease) < 1) return hollow(x, y, z, 0) < 1 ? 0 : z > front - 1 ? "hem" : hollow(x, y, z, 0.5) < 1 ? "inner" : "green";
  // the soft point that hangs behind
  const k = (y - 23.5) / 8; if (k > 0 && k < 1 && z < -4) { const w = 0.7 + 2.5 * k, c = -6.5 - (1 - k) * 1; if ((x / w) ** 2 + ((z - c) / (0.7 + k)) ** 2 < 1) return "green"; }
  return 0;
}

/* ---- the brow band ---- */
/** How far the sculpted forehead stands out, from the middle line outward, one number a half pixel. */
const BROW = [5.75, 5.75, 5.9, 5.9, 6, 5.5, 4.9, 4.4];
const band = (x: number, y: number, z: number): Tint | 0 => {
  const i = Math.floor(Math.abs(x) * 2), top = BROW[i]; if (top === undefined || z < top - 1) return 0;
  const face = top + 0.35, mid = Math.abs(y - 30.625) < 0.2, at = Math.abs(x) % 1.25; if (z > face) return z < face + 0.25 && mid && at > 0.5 && at < 0.8 ? "rivet" : 0;
  return y < 30.25 ? "seam" : "steel";
};

/* ---- the shoulder straps ---- */
/** From behind each medallion, over the shoulder, to the cape's pins. Three pressed pleats a side. */
const STRAP: [number, number, number][] = [[24.4, 3.1, 4.9], [24.8, 2.4, 5.1], [25, 0.6, 5.6], [24.9, -1.6, 5.9], [24, -3.2, 6]];
const strap = (x: number, y: number, z: number): Tint | 0 => {
  let best = 9, cx = 0; for (let i = 0; i < STRAP.length - 1; i++) { const a = STRAP[i]!, b = STRAP[i + 1]!, dy = b[0] - a[0], dz = b[1] - a[1], k = clamp(((y - a[0]) * dy + (z - a[1]) * dz) / (dy * dy + dz * dz), 0, 1), d = Math.hypot(y - a[0] - dy * k, z - a[1] - dz * k); if (d < best) { best = d; cx = a[2] + (b[2] - a[2]) * k; } }
  const u = Math.abs(x) - cx; if (Math.abs(u) > 1.6) return 0; const ridge = Math.abs(u) > 1.25 || Math.abs(u) < 0.45;
  return best < (ridge ? 0.62 : 0.36) ? (Math.abs(u) > 1.25 ? "hem" : "green") : 0;
};

/* ---- blocks to faces ---- */
export interface Built { /** four corners a face, in his resting space */ at: Float32Array; normal: Float32Array; uv: Float32Array; index: Uint32Array; px: Uint8ClampedArray; size: number; faces: number }
const LIGHT: V3 = [-0.45, 0.72, 0.53], WAYS: V3[] = [[0, 0, 1], [0, 0, -1], [-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, -1, 0]];
/** Every face that shows, one square of the sheet a block, shaded by its slope and by how shut in it is. */
function build(lo: V3, hi: V3, s: number, size: number, what: (x: number, y: number, z: number) => Tint | 0): Built {
  const n = lo.map((v, i) => Math.round((hi[i]! - v) / s)) as V3, g: (Tint | 0)[] = new Array(n[0] * n[1] * n[2]).fill(0), at = (x: number, y: number, z: number) => (x * n[1] + y) * n[2] + z;
  const has = (x: number, y: number, z: number) => x >= 0 && y >= 0 && z >= 0 && x < n[0] && y < n[1] && z < n[2] && g[at(x, y, z)] !== 0;
  for (let x = 0; x < n[0]; x++) for (let y = 0; y < n[1]; y++) for (let z = 0; z < n[2]; z++) g[at(x, y, z)] = what(lo[0] + (x + 0.5) * s, lo[1] + (y + 0.5) * s, lo[2] + (z + 0.5) * s);
  const R = 3, paint = (x: number, y: number, z: number, D: V3): V3 => {
    const m = g[at(x, y, z)] as Tint, v: V3 = [0, 0, 0]; let shut = 0, all = 0;
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) { const full = has(x + a, y + b, z + c); if (!full) { v[0] += a; v[1] += b; v[2] += c; } const out = a * D[0] + b * D[1] + c * D[2]; if (out > 0) { all++; if (full) shut++; } }
    const l = Math.hypot(...v) || 1, lit = [0, 1, 2].reduce((q, i) => q + ((v[i]! / l) * 0.6 + D[i]! * 0.4) * LIGHT[i]!, 0), P: V3 = [lo[0] + (x + 0.5) * s, lo[1] + (y + 0.5) * s, lo[2] + (z + 0.5) * s];
    const steel = m === "steel" || m === "rivet" || m === "seam", grain = steel ? (hash(Math.floor(P[0] / 1.5), y, 3) - 0.5) * 0.16 : (hash(Math.floor(P[0]), Math.floor(P[1]), Math.floor(P[2])) - 0.5) * 0.07; // brushed along the band; soft on cloth
    const press = m === "green" && s > 0.4 ? fold(...P) * 0.11 : 0, tones = RAMP[m]; return tones[clamp(Math.round((BASE[m] + (lit - 0.25) * 0.26 - (shut / all) * 0.6 + grain + press) * (tones.length - 1)), 0, tones.length - 1)]!;
  };
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], px = new Uint8ClampedArray(size * size * 4); let cx = 0, cy = 0, tall = 0;
  const jobs: { v: V3[]; D: V3; w: number; h: number; px: V3[] }[] = [];
  for (const D of WAYS) {
    const w = D[2] ? 2 : D[0] ? 0 : 1, a = w === 0 ? 2 : 0, b = w === 1 ? 2 : 1;
    for (let l = 0; l < n[w]!; l++) {
      const U = n[a]!, V = n[b]!, show = new Uint8Array(U * V), c: V3 = [0, 0, 0]; for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { c[w] = l; c[a] = i; c[b] = j; if (has(...c) && !has(c[0] + D[0], c[1] + D[1], c[2] + D[2])) show[j * U + i] = 1; }
      for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
        if (!show[j * U + i]) continue; let W = 1, H = 1; while (i + W < U && show[j * U + i + W]) W++; while (j + H < V && Array.from({ length: W }, (_, k) => show[(j + H) * U + i + k]).every(Boolean)) H++;
        const cells: V3[] = []; for (let q = 0; q < H; q++) for (let k = 0; k < W; k++) { show[(j + q) * U + i + k] = 0; c[w] = l; c[a] = i + k; c[b] = j + q; cells.push(paint(...c, D)); }
        const corner = (k: number, q: number) => { const o: V3 = [0, 0, 0]; o[w] = lo[w]! + (l + (D[w]! > 0 ? 1 : 0)) * s; o[a] = lo[a]! + (i + k) * s; o[b] = lo[b]! + (j + q) * s; return o; };
        jobs.push({ v: [corner(0, 0), corner(W, 0), corner(W, H), corner(0, H)], D, w: W, h: H, px: cells });
      }
    }
  }
  jobs.sort((p, q) => q.h - p.h || q.w - p.w);
  for (const f of jobs) {
    if (cx + f.w + 2 > size) { cx = 0; cy += tall; tall = 0; } if (cy + f.h + 2 > size) throw new Error("cowl: the sheet is full");
    for (let y = -1; y <= f.h; y++) for (let x = -1; x <= f.w; x++) { const c = f.px[clamp(y, 0, f.h - 1) * f.w + clamp(x, 0, f.w - 1)]!; px.set([c[0], c[1], c[2], 255], ((cy + 1 + y) * size + cx + 1 + x) * 4); } // its own colours a pixel past its edge: no seams
    const o = pos.length / 3, [p, q, , r] = f.v as [V3, V3, V3, V3], e = q.map((v, i) => v - p[i]!) as V3, u = r.map((v, i) => v - p[i]!) as V3, turn = (e[1] * u[2] - e[2] * u[1]) * f.D[0] + (e[2] * u[0] - e[0] * u[2]) * f.D[1] + (e[0] * u[1] - e[1] * u[0]) * f.D[2];
    for (const v of f.v) { pos.push(...v); nor.push(...f.D); } for (const [x, y] of [[0, 0], [f.w, 0], [f.w, f.h], [0, f.h]] as const) uv.push((cx + 1 + x) / size, (cy + 1 + y) / size);
    idx.push(...(turn > 0 ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2])); cx += f.w + 2; tall = Math.max(tall, f.h + 2);
  }
  return { at: Float32Array.from(pos), normal: Float32Array.from(nor), uv: Float32Array.from(uv), index: Uint32Array.from(idx), px, size, faces: jobs.length };
}
/** What each piece hangs on, and how to make it. */
export const COWL: { bone: "hood" | "mask" | "body"; steel: boolean; make: () => Built }[] = [
  { bone: "hood", steel: false, make: () => build([-9, 22.5, -9.5], [9, 38, 10], 0.5, 256, hood) },
  { bone: "mask", steel: true, make: () => build([-4.25, 30, 3], [4.25, 31.25, 7], 0.25, 128, band) },
  { bone: "body", steel: false, make: () => build([-8, 23, -4.5], [8, 26, 5], 0.5, 128, strap) },
];
