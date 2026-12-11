/**
 * 🎨 NEONICONS: cutting the sheet Neon drew into single icons. Neon (Gemini) answers a round with one picture of several
 * icons on a plain background; this finds each icon on it, gives it a square of its own, and lifts the background out,
 * so every icon sits on the Builder's own panels. Plain and import-free, so tests/neonicons.mjs reads it with no page.
 *
 *   1. the background is the colour of the corners;
 *   2. rows with drawing in them make bands, columns with drawing in a band make cells (small gaps inside one icon are
 *      closed, specks dropped);
 *   3. each cell is tightened to its drawing and made square with a little room round it;
 *   4. a sheet the cut cannot read (one blur of glow, a gradient) falls back to the 3 by 2 grid the round asked for.
 */

export interface Pixels { width: number; height: number; data: Uint8ClampedArray | Uint8Array }
export interface Box { x: number; y: number; w: number; h: number }

const at = (p: Pixels, x: number, y: number) => (y * p.width + x) * 4;

/** The four corners' colours (8 by 8 each). */
function cornersOf(p: Pixels): [number, number, number, number][] {
  const n = Math.max(1, Math.min(8, Math.floor(Math.min(p.width, p.height) / 8)));
  return [[0, 0], [p.width - n, 0], [0, p.height - n], [p.width - n, p.height - n]].map(([cx, cy]) => {
    const s = [0, 0, 0, 0];
    for (let y = cy!; y < cy! + n; y++) for (let x = cx!; x < cx! + n; x++) { const i = at(p, x, y); for (let k = 0; k < 4; k++) s[k]! += p.data[i + k]!; }
    return s.map((v) => v / (n * n)) as [number, number, number, number];
  });
}
const dist = (a: readonly number[], b: readonly number[]) => Math.max(Math.abs(a[0]! - b[0]!), Math.abs(a[1]! - b[1]!), Math.abs(a[2]! - b[2]!));
/** A plain background: three of the four corners the same colour (one may hold a drawing's edge). */
export function plainGround(p: Pixels): boolean { const c = cornersOf(p); return c.some((a) => c.filter((b) => dist(a, b) < 28).length >= 3); }
/** The background: the average of the four corners, skipping a corner that is far from the rest. */
export function backgroundOf(p: Pixels): [number, number, number, number] {
  const corners = cornersOf(p);
  const keep = corners.filter((c) => corners.filter((d) => dist(c, d) < 24).length >= 2);
  const use = keep.length ? keep : corners;
  return [0, 1, 2, 3].map((k) => use.reduce((s, c) => s + c[k]!, 0) / use.length) as [number, number, number, number];
}

/** How far one pixel is from the background (0 on it, 255 far); a see-through pixel counts as background. */
export function away(p: Pixels, i: number, bg: readonly number[]): number {
  const a = p.data[i + 3]!;
  if (a < 24 && bg[3]! < 128) return 0;
  if (bg[3]! < 128) return a;
  return Math.max(Math.abs(p.data[i]! - bg[0]!), Math.abs(p.data[i + 1]! - bg[1]!), Math.abs(p.data[i + 2]! - bg[2]!));
}

/** Runs of `true` in a line, with gaps shorter than `gap` closed and runs shorter than `min` dropped. */
export function runs(line: readonly boolean[], gap: number, min: number): [number, number][] {
  const out: [number, number][] = [];
  let s = -1;
  for (let i = 0; i <= line.length; i++) {
    const on = i < line.length && line[i];
    if (on && s < 0) s = i;
    if (!on && s >= 0) { out.push([s, i]); s = -1; }
  }
  const merged: [number, number][] = [];
  for (const r of out) { const last = merged[merged.length - 1]; if (last && r[0] - last[1] < gap) last[1] = r[1]; else merged.push([r[0], r[1]]); }
  return merged.filter(([a, b]) => b - a >= min);
}

/** The equal grid the round asked for, each cell's centre square. */
export function gridBoxes(width: number, height: number, cols = 3, rows = 2): Box[] {
  const cw = width / cols, ch = height / rows, side = Math.floor(Math.min(cw, ch) * 0.92);
  const out: Box[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: Math.round(c * cw + (cw - side) / 2), y: Math.round(r * ch + (ch - side) / 2), w: side, h: side });
  return out;
}

/** Every icon on a sheet, left to right in each row, top row first; each a square inside the picture. */
export function cutSheet(p: Pixels, threshold = 40): { boxes: Box[]; how: "found" | "grid" | "whole" } {
  const { width: W, height: H } = p;
  if (!plainGround(p)) return { boxes: gridBoxes(W, H), how: "grid" };
  const bg = backgroundOf(p);
  const on = new Uint8Array(W * H);
  let total = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (away(p, at(p, x, y), bg) > threshold) { on[y * W + x] = 1; total++; }
  /* Nothing drawn, or the whole picture drawn on (no plain background): the round's grid. */
  if (total < W * H * 0.004 || total > W * H * 0.8) return { boxes: gridBoxes(W, H), how: "grid" };
  const rowCount = new Array<number>(H).fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) rowCount[y]! += on[y * W + x]!;
  const bands = runs(rowCount.map((c) => c > Math.max(1, W * 0.003)), Math.max(2, H * 0.025), Math.max(3, H * 0.05));
  const boxes: Box[] = [];
  for (const [y0, y1] of bands) {
    const colCount = new Array<number>(W).fill(0);
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) colCount[x]! += on[y * W + x]!;
    for (const [x0, x1] of runs(colCount.map((c) => c > 0), Math.max(2, W * 0.025), Math.max(3, W * 0.05))) {
      let t = y1, b = y0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (on[y * W + x]) { if (y < t) t = y; if (y >= b) b = y + 1; }
      if (b <= t) continue;
      boxes.push(squareOf({ x: x0, y: t, w: x1 - x0, h: b - t }, W, H));
    }
  }
  if (boxes.length === 1) return { boxes, how: "whole" };
  if (boxes.length < 2 || boxes.length > 12) return { boxes: gridBoxes(W, H), how: "grid" };
  /* A cut that found one icon far bigger than the rest read two icons as one: the grid is the better guess. */
  const sides = boxes.map((b) => b.w).sort((a, b) => a - b);
  if (sides[sides.length - 1]! > sides[Math.floor(sides.length / 2)]! * 2.2) return { boxes: gridBoxes(W, H), how: "grid" };
  return { boxes, how: "found" };
}

/** A box made square round its centre with 12% room, kept inside the picture. */
export function squareOf(b: Box, W: number, H: number): Box {
  const side = Math.min(W, H, Math.round(Math.max(b.w, b.h) * 1.12) + 2);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const x = Math.round(Math.min(Math.max(0, cx - side / 2), W - side)), y = Math.round(Math.min(Math.max(0, cy - side / 2), H - side));
  return { x, y, w: side, h: side };
}

/** Lifts the background out of a cut icon (in place): on it is clear, far from it is solid, a soft edge between. */
export function liftBackground(p: Pixels, bg: readonly number[], lo = 18, hi = 64): void {
  if (bg[3]! < 128) return;
  for (let i = 0; i < p.data.length; i += 4) {
    const d = away(p, i, bg);
    const a = d <= lo ? 0 : d >= hi ? 1 : (d - lo) / (hi - lo);
    p.data[i + 3] = Math.round(p.data[i + 3]! * a);
  }
}
