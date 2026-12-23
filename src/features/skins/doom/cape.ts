/**
 * 🎭 DOOMPERFECT: the cape as real cloth. A sheet of points held by threads (length, cross and fold), pinned along his
 * shoulders, pulled by gravity, pushed by the air he moves through and kept out of his body, arms, legs and the ground.
 * Nothing is played back: how he moves is the only thing that moves it. The live stage steps it every frame; the maker
 * runs the same code to bake the rounds' clips. Units are skin pixels and seconds.
 */
import { place, unplace, rot, type Placed, type V3 } from "./rig.ts";

export const COLS = 15, ROWS = 19, N = COLS * ROWS;
export const LENGTH = 22.4, HEM = 31;
const at = (c: number, r: number) => r * COLS + c;

/** Where the top edge is pinned, in his resting space: out on each shoulder, where the medallions' straps come over, and round behind the collar. */
const EDGE: V3[] = [[-7.7, 23.6, -1.7], [-6.2, 24.3, -3.1], [-4.2, 24.3, -3.7], [-1.6, 24, -4.4], [1.6, 24, -4.4], [4.2, 24.3, -3.7], [6.2, 24.3, -3.1], [7.7, 23.6, -1.7]];
/** 🎭 DOOMCOWL: the pressed pleats, the same on both sides of his spine: 1 a ridge, -1 a valley, deepest where the shoulders carry the weight. */
export const PLEAT = Array.from({ length: COLS }, (_, c) => { const o = Math.abs(c - (COLS - 1) / 2); return c === 0 || c === COLS - 1 ? 0 : Math.round(Math.cos((o * Math.PI) / 2)) * (0.6 + 0.4 * (o / 6)); });
export const PINS: V3[] = Array.from({ length: COLS }, (_, c) => { const f = (c / (COLS - 1)) * (EDGE.length - 1), i = Math.min(EDGE.length - 2, Math.floor(f)), k = f - i, a = EDGE[i]!, b = EDGE[i + 1]!; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k - 0.5 - PLEAT[c]! * 0.85]; });

/** Boxes the cloth may not enter: the bone, its low and high corner, and the ways out (so cloth never gets pushed through to his front). */
const SOLID: { bone: string; lo: V3; hi: V3; out: ("back" | "left" | "right" | "down")[] }[] = [
  { bone: "body", lo: [-4.9, 12, -3.1], hi: [4.9, 24, 3], out: ["back", "left", "right"] },
  { bone: "body", lo: [-6.1, 20.4, -4.2], hi: [6.1, 23.9, 3], out: ["back"] }, { bone: "head", lo: [-6.2, 24.6, -7.4], hi: [6.2, 35, 5], out: ["back", "down"] }, // his collar, and the hood
  { bone: "rightArm", lo: [-8.9, 9.6, -2.7], hi: [-3.6, 23.4, 2.6], out: ["back", "right"] }, { bone: "leftArm", lo: [3.6, 9.6, -2.7], hi: [8.9, 23.4, 2.6], out: ["back", "left"] },
  { bone: "skirtBR", lo: [-5.4, 7, -3.7], hi: [0.3, 13.4, 1], out: ["back", "right"] }, { bone: "skirtBL", lo: [-0.3, 7, -3.7], hi: [5.4, 13.4, 1], out: ["back", "left"] },
  { bone: "rightLeg", lo: [-4.5, -0.2, -2.9], hi: [0.2, 12, 2.6], out: ["back", "right"] }, { bone: "leftLeg", lo: [-0.2, -0.2, -2.9], hi: [4.5, 12, 2.6], out: ["back", "left"] },
];
export interface Feel { gravity: number; /** how hard the air pushes */ air: number; /** how fast the cloth calms */ calm: number; /** 0 silk, 1 heavy wool */ stiff: number; /** how much it bellies out and rolls when the air runs along it */ billow: number }
export const FEEL: Feel = { gravity: 150, air: 0.021, calm: 1.1, stiff: 0.45, billow: 0.0045 };

const hash = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const smooth = (x: number, s: number) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return (hash(i, s) * (1 - k) + hash(i + 1, s) * k) * 2 - 1; };

export class Cape {
  x = new Float32Array(N * 3); private o = new Float32Array(N * 3); private pin = new Float32Array(COLS * 3); private a: Int16Array; private b: Int16Array; private rest: Float32Array; private give: Float32Array; private time = 0; private started = false;
  feel: Feel;
  constructor(feel: Feel = { ...FEEL }) {
    this.feel = feel;
    const A: number[] = [], B: number[] = [], L: number[] = [], K: number[] = [];
    const flat = (c: number, r: number): [number, number] => { const v = r / (ROWS - 1), top = PINS.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - PINS[i]![0], p[1] - PINS[i]![1], p[2] - PINS[i]![2]), 0), w = top + (HEM - top) * v; return [(c / (COLS - 1) - 0.5) * w, v * LENGTH * (1 - 0.05 * Math.abs(c / (COLS - 1) - 0.5) * 2)]; };
    const tie = (c: number, r: number, d: number, e: number, k: number) => { if (d < 0 || d >= COLS || e >= ROWS) return; const p = flat(c, r), q = flat(d, e); A.push(at(c, r)); B.push(at(d, e)); L.push(Math.hypot(p[0] - q[0], p[1] - q[1])); K.push(k); }, crease = (c: number, r: number) => 1 - 0.3 * Math.min(1, Math.abs(PLEAT[c] ?? 0)) * (1 - (0.95 * r) / (ROWS - 1)); // across a fold the cloth is happy a little shut: the pleats stay in, and open toward the hem
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { tie(c, r, c, r + 1, 0); if (r) tie(c, r, c + 1, r, 0); tie(c, r, c + 1, r + 1, 1); tie(c, r, c - 1, r + 1, 1); tie(c, r, c, r + 2, 2); if (r && c + 2 < COLS) { const p = PLEAT[c + 1] ? 4 : 3; tie(c, r, c + 2, r, p); L[L.length - 1]! *= crease(c + 1, r); } }
    this.a = Int16Array.from(A); this.b = Int16Array.from(B); this.rest = Float32Array.from(L); this.give = Float32Array.from(K);
  }
  /** Hangs it straight down from where he stands now. */
  hang(M: Record<string, Placed>) {
    const back = rot(M.body!.q, [0, 0, -1]);
    for (let c = 0; c < COLS; c++) { const p = place(M.body!, PINS[c]!); for (let r = 0; r < ROWS; r++) { const d = r / (ROWS - 1), i = at(c, r) * 3; this.x[i] = p[0] + back[0] * (d * 3.2 + PLEAT[c]! * 0.5 * (1 - d)); this.x[i + 1] = Math.max(0.3, p[1] - d * LENGTH * 0.985); this.x[i + 2] = p[2] + back[2] * d * 3.2; } for (let k = 0; k < 3; k++) this.pin[c * 3 + k] = p[k]!; }
    this.o.set(this.x); this.started = true;
  }
  /** One frame. `wind` is the air's own speed; the air he meets by moving comes out of the points' own speed. */
  step(dt: number, M: Record<string, Placed>, wind: V3 = [0, 0, 0], ground: number | null = 0.25) {
    if (!this.started) this.hang(M);
    const { x, o, a, b, rest, give, pin } = this, f = this.feel, n = Math.max(1, Math.min(16, Math.ceil(dt * 480))), h = dt / n, want = PINS.map((p) => place(M.body!, p)), from = pin.slice();
    if (Math.hypot(want[0]![0] - from[0]!, want[0]![1] - from[1]!, want[0]![2] - from[2]!) > 40) { this.hang(M); return; } // he was put somewhere else
    const bend = 1 - f.stiff, soft = [0, 2e-6 + bend * 1.2e-5, 6e-5 + bend * 5e-4, 1.2e-4 + bend * 1.1e-3, 8e-4 + bend * 2e-3], hh = h * h, keep = Math.exp(-f.calm * h);
    for (let s = 1; s <= n; s++) {
      this.time += h; const t = this.time;
      for (let i = COLS; i < N; i++) { const k = i * 3; for (let d = 0; d < 3; d++) { const v = (x[k + d]! - o[k + d]!) * keep; o[k + d] = x[k + d]!; x[k + d]! += v; } x[k + 1]! -= f.gravity * hh; }
      // 🎭 DOOMCOWL: air running along a sheet pulls it out into a belly and sends rolls down it; still air does nothing
      // air, one patch at a time: only what meets the cloth face on pushes it, so it fills, spills and flutters by itself
      for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) {
        const p = at(c, r) * 3, q = p + 3, u = p + COLS * 3, w = u + 3;
        const ex = x[w]! - x[p]!, ey = x[w + 1]! - x[p + 1]!, ez = x[w + 2]! - x[p + 2]!, gx = x[u]! - x[q]!, gy = x[u + 1]! - x[q + 1]!, gz = x[u + 2]! - x[q + 2]!;
        let nx = ey * gz - ez * gy, ny = ez * gx - ex * gz, nz = ex * gy - ey * gx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const V = (d: number) => (x[p + d]! - o[p + d]! + x[q + d]! - o[q + d]! + x[u + d]! - o[u + d]! + x[w + d]! - o[w + d]!) / (4 * h);
        const vx = wind[0] - V(0), vy = wind[1] - V(1), vz = wind[2] - V(2), sp = Math.min(260, Math.hypot(vx, vy, vz)), g = sp * 0.2, ph = r * 0.23 - t * (1.6 + sp * 0.035);
        const into = (vx + smooth(ph + c * 0.11, 3) * g) * nx + (vy + smooth(ph * 0.9 + c * 0.17, 7) * g) * ny + (vz + smooth(ph * 1.1 - c * 0.13, 11) * g) * nz;
        const push = Math.max(-1400, Math.min(1400, f.air * into * Math.abs(into) + f.billow * Math.max(0, sp - 20) * sp * Math.sin((Math.PI * (c + 0.5)) / (COLS - 1)) * (0.6 + 0.4 * Math.sin(r * 0.42 - t * (3 + sp * 0.03) + Math.sin(t * 0.9 + c * 0.35) * 0.6)))) * hh;
        for (const k of [p, q, u, w]) if (k >= COLS * 3) { x[k]! += nx * push; x[k + 1]! += ny * push; x[k + 2]! += nz * push; }
      }
      for (let c = 0; c < COLS; c++) for (let d = 0; d < 3; d++) { const v = from[c * 3 + d]! + ((want[c]![d as 0] - from[c * 3 + d]!) * s) / n; x[c * 3 + d] = v; o[c * 3 + d] = v; }
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < a.length; i++) {
        const p = a[i]! * 3, q = b[i]! * 3, dx = x[q]! - x[p]!, dy = x[q + 1]! - x[p + 1]!, dz = x[q + 2]! - x[p + 2]!, l = Math.hypot(dx, dy, dz) || 1e-6, wa = p < COLS * 3 ? 0 : 1, wb = q < COLS * 3 ? 0 : 1;
        const kind = give[i]!; if (!(wa + wb) || ((kind === 2 || kind === 3) && l > rest[i]!)) continue; // fold threads only push: cloth bends, it does not spring. Only a pressed pleat (4) also draws itself shut
        const m = (l - rest[i]!) / (wa + wb + soft[kind]! / hh) / l;
        x[p]! += dx * m * wa; x[p + 1]! += dy * m * wa; x[p + 2]! += dz * m * wa; x[q]! -= dx * m * wb; x[q + 1]! -= dy * m * wb; x[q + 2]! -= dz * m * wb;
      }
      if (s % 2 === 0 || s === n) this.collide(M, ground);
    }
    for (let c = 0; c < COLS; c++) for (let d = 0; d < 3; d++) pin[c * 3 + d] = want[c]![d as 0];
  }
  private collide(M: Record<string, Placed>, ground: number | null) {
    const { x, o } = this;
    for (let i = COLS; i < N; i++) {
      const k = i * 3;
      for (const B of SOLID) {
        const m = M[B.bone]!, dx = x[k]! - m.t[0], dy = x[k + 1]! - m.t[1], dz = x[k + 2]! - m.t[2]; if (dx * dx + dy * dy + dz * dz > 420) continue;
        const v = unplace(m, [x[k]!, x[k + 1]!, x[k + 2]!]);
        if (v[0] <= B.lo[0] || v[0] >= B.hi[0] || v[1] <= B.lo[1] || v[1] >= B.hi[1] || v[2] <= B.lo[2] || v[2] >= B.hi[2]) continue;
        let best = 1e9, to: V3 = v;
        for (const w of B.out) { const d = w === "back" ? v[2] - B.lo[2] : w === "right" ? (v[0] - B.lo[0]) * 1.5 : w === "left" ? (B.hi[0] - v[0]) * 1.5 : v[1] - B.lo[1]; if (d < best) { best = d; to = w === "back" ? [v[0], v[1], B.lo[2]] : w === "right" ? [B.lo[0], v[1], v[2]] : w === "left" ? [B.hi[0], v[1], v[2]] : [v[0], B.lo[1], v[2]]; } }
        const g = place(m, to); for (let d = 0; d < 3; d++) { x[k + d] = g[d as 0]; o[k + d]! += (g[d as 0] - o[k + d]!) * 0.35; } // rubs along him instead of bouncing
      }
      if (ground !== null && x[k + 1]! < ground) { x[k + 1] = ground; o[k]! += (x[k]! - o[k]!) * 0.5; o[k + 2]! += (x[k + 2]! - o[k + 2]!) * 0.5; o[k + 1] = ground; }
    }
  }
}

/** The way each point faces (outward, away from his back). */
export function normals(x: ArrayLike<number>, out = new Float32Array(N * 3)): Float32Array {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const l = at(Math.max(0, c - 1), r) * 3, q = at(Math.min(COLS - 1, c + 1), r) * 3, u = at(c, Math.max(0, r - 1)) * 3, d = at(c, Math.min(ROWS - 1, r + 1)) * 3, i = at(c, r) * 3;
    const ax = x[q]! - x[l]!, ay = x[q + 1]! - x[l + 1]!, az = x[q + 2]! - x[l + 2]!, bx = x[d]! - x[u]!, by = x[d + 1]! - x[u + 1]!, bz = x[d + 2]! - x[u + 2]!;
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, L = Math.hypot(nx, ny, nz) || 1; out[i] = nx / L; out[i + 1] = ny / L; out[i + 2] = nz / L;
  }
  return out;
}
export const THICK = 0.22;
/** The sheet as two faces and an edge. Corners 0 to N-1 are the outside, N to 2N-1 the lining; `uv` runs 0 to 1 across and down. */
export const SHEET = (() => {
  const uv: number[] = [], outer: number[] = [], inner: number[] = [], rim: number[] = [];
  for (let k = 0; k < 2; k++) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) uv.push(c / (COLS - 1), r / (ROWS - 1));
  for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const p = at(c, r), q = p + 1, u = p + COLS, w = u + 1; if ((r + c) % 2) { outer.push(p, q, u, q, w, u); inner.push(N + p, N + u, N + q, N + q, N + u, N + w); } else { outer.push(p, w, u, p, q, w); inner.push(N + p, N + u, N + w, N + p, N + w, N + q); } }
  const strip = (i: number[], flip: boolean) => { for (let k = 0; k < i.length - 1; k++) { const p = i[k]!, q = i[k + 1]!; if (flip) rim.push(p, q, N + p, q, N + q, N + p); else rim.push(p, N + p, q, q, N + p, N + q); } };
  strip(Array.from({ length: COLS }, (_, c) => at(c, ROWS - 1)), false); strip(Array.from({ length: ROWS }, (_, r) => at(0, r)), false); strip(Array.from({ length: ROWS }, (_, r) => at(COLS - 1, r)), true);
  return { uv, outer, inner, rim };
})();
export function sheetPoints(x: ArrayLike<number>, out: Float32Array = new Float32Array(N * 6), n = normals(x)): Float32Array {
  for (let i = 0; i < N * 3; i++) { out[i] = x[i]! + n[i]! * THICK; out[N * 3 + i] = x[i]! - n[i]! * THICK; }
  return out;
}
