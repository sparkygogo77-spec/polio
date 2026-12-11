/**
 * 🧟 ZOMBIESAND: a flow field toward the player over the block grid (one cell a block column). A breadth-first walk out
 * from the player's cell gives every cell its steps to him; a zombie anywhere asks `flowDir` which way is one step
 * closer. A zombie walks up a step of at most `stepUp` blocks (1, a block it can climb) and down a drop of at most
 * `drop` (3), never into water. Built for the player's cell; built again when he crosses into another cell or the
 * ground under the field changes (`groundKey`): a broken or placed block.
 *
 * Pure (no imports), so Node runs it directly (tests/zombies-flow.mjs). One build of a 48-radius field is ~9,400 cells.
 */

export type Height = (x: number, z: number) => number | null;
export type Flow = {
  /** The field's lowest cell (x, z) and its width in cells. */
  x0: number; z0: number; size: number;
  /** The player's cell. */
  gx: number; gz: number;
  /** Steps to the player for each cell, -1 where he cannot be reached. */
  dist: Int32Array;
  /** Each cell's ground height (NaN where there is none). */
  h: Float32Array;
  stepUp: number; drop: number;
};

const cell = (v: number) => Math.floor(v);

/** Builds the field round the player at (px, pz) out to `radius` blocks. */
export function buildFlow(px: number, pz: number, radius: number, height: Height, opts: { stepUp?: number; drop?: number; water?: (x: number, z: number) => boolean } = {}): Flow {
  const stepUp = opts.stepUp ?? 1, drop = opts.drop ?? 3;
  const r = Math.max(2, Math.ceil(radius)), size = r * 2 + 1;
  const gx = cell(px), gz = cell(pz), x0 = gx - r, z0 = gz - r;
  const h = new Float32Array(size * size), dist = new Int32Array(size * size).fill(-1);
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) {
    const x = x0 + i, z = z0 + j, y = height(x + 0.5, z + 0.5);
    h[j * size + i] = y === null || !Number.isFinite(y) || opts.water?.(x + 0.5, z + 0.5) ? NaN : y;
  }
  const at = (i: number, j: number) => j * size + i;
  const q = new Int32Array(size * size);
  let head = 0, tail = 0;
  const start = at(r, r);
  if (!Number.isNaN(h[start]!)) { dist[start] = 0; q[tail++] = start; }
  while (head < tail) {
    const c = q[head++]!, ci = c % size, cj = (c - ci) / size, hc = h[c]!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const ni = ci + di, nj = cj + dj;
      if (ni < 0 || nj < 0 || ni >= size || nj >= size) continue;
      const n = at(ni, nj);
      if (dist[n]! >= 0) continue;
      const hn = h[n]!;
      if (Number.isNaN(hn)) continue;
      /* A zombie on n steps to c: up at most stepUp, down at most drop. */
      if (hc - hn > stepUp + 1e-6 || hn - hc > drop + 1e-6) continue;
      dist[n] = dist[c]! + 1;
      q[tail++] = n;
    }
  }
  return { x0, z0, size, gx, gz, dist, h, stepUp, drop };
}

/** Steps to the player from a spot, or -1 (unreachable or outside the field). */
export function flowSteps(f: Flow, x: number, z: number): number {
  const i = cell(x) - f.x0, j = cell(z) - f.z0;
  if (i < 0 || j < 0 || i >= f.size || j >= f.size) return -1;
  return f.dist[j * f.size + i]!;
}

/**
 * Which way to walk from (x, z): a unit [dx, dz] toward the neighbouring cell nearest the player (diagonals only when
 * both sides are open, so it never cuts a corner), or straight at the player once in his cell; null when there is no
 * way (outside the field, or cut off).
 */
export function flowDir(f: Flow, x: number, z: number): [number, number] | null {
  const ci = cell(x) - f.x0, cj = cell(z) - f.z0;
  if (ci < 0 || cj < 0 || ci >= f.size || cj >= f.size) return null;
  const here = f.dist[cj * f.size + ci]!;
  if (here < 0) return null;
  const toward = (tx: number, tz: number): [number, number] | null => { const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz); return d < 1e-6 ? null : [dx / d, dz / d]; };
  if (here === 0) return toward(f.gx + 0.5, f.gz + 0.5);
  const d = (i: number, j: number) => (i < 0 || j < 0 || i >= f.size || j >= f.size ? -1 : f.dist[j * f.size + i]!);
  const hh = (i: number, j: number) => f.h[j * f.size + i]!;
  /* Whether a zombie in cell (i, j) can step to (k, l): up at most stepUp, down at most drop. */
  const can = (i: number, j: number, k: number, l: number) => { if (d(k, l) < 0) return false; const a = hh(i, j), b = hh(k, l); return b - a <= f.stepUp + 1e-6 && a - b <= f.drop + 1e-6; };
  let best: [number, number] | null = null, bestV = here;
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const v = d(ci + di, cj + dj);
    if (v < 0 || !can(ci, cj, ci + di, cj + dj)) continue;
    if (di && dj && (!can(ci, cj, ci + di, cj) || !can(ci, cj, ci, cj + dj))) continue;
    /* A diagonal saves a step: count it as 1.4 steps against two. */
    const score = di && dj ? v - 0.6 : v;
    if (score < bestV - 1e-9) { bestV = score; best = [di, dj]; }
  }
  if (!best) return null;
  return toward(f.x0 + ci + best[0] + 0.5, f.z0 + cj + best[1] + 0.5);
}

/** Whether the player at (px, pz) has crossed out of the field's cell (build it again). */
export const flowStale = (f: Flow, px: number, pz: number) => cell(px) !== f.gx || cell(pz) !== f.gz;

/** A fingerprint of the field's ground (every cell): changes when a block under the field is broken or placed. */
export function groundKey(f: Flow, height: Height): number {
  let k = 0;
  for (let j = 0; j < f.size; j++) for (let i = 0; i < f.size; i++) { const y = height(f.x0 + i + 0.5, f.z0 + j + 0.5); k = (k * 31 + (y === null ? 7 : Math.round(y * 8))) | 0; }
  return k;
}
