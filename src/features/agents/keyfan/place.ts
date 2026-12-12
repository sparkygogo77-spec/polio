/**
 * 🪭 KEYFAN (J, 11 Dec 2026: "it should slide out its options to its emmediate neighboring icons depending on
 * orientation"): where a key's choices land. Plain numbers in and out, so a Node test reads it with no page.
 *
 * The choices go in one straight line from the key they came from: left, right, up or down, whichever lands on the
 * most neighbouring keys while staying on screen and off every key already out.
 */
export interface Box { x: number; y: number; w: number; h: number }
export type Way = "left" | "right" | "up" | "down";
const WAYS: readonly Way[] = ["left", "right", "up", "down"];

export const hits = (a: Box, b: Box) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
const inside = (a: Box, b: Box) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

/** The squares of one line of choices, nearest first. */
export function lineOf(from: Box, way: Way, count: number, size: number, gap: number): Box[] {
  const cx = from.x + (from.w - size) / 2, cy = from.y + (from.h - size) / 2, step = size + gap;
  return Array.from({ length: count }, (_, i) => ({
    x: way === "right" ? from.x + from.w + gap + i * step : way === "left" ? from.x - step - i * step : cx,
    y: way === "down" ? from.y + from.h + gap + i * step : way === "up" ? from.y - step - i * step : cy,
    w: size, h: size,
  }));
}

export interface Room { size: number; gap: number; screen: Box; taken: readonly Box[]; keys: readonly Box[] }

/** The squares for `count` choices slid out of `from`. */
export function place(from: Box, count: number, { size, gap, screen, taken, keys }: Room): Box[] {
  const free = (b: Box) => inside(b, screen) && !taken.some((t) => hits(b, t)) && !hits(b, from);
  let best: { line: Box[]; score: number } | null = null;
  for (const way of WAYS) {
    const line = lineOf(from, way, count, size, gap);
    if (!line.every(free)) continue;
    const score = line.filter((b) => keys.some((k) => hits(b, k))).length;
    if (!best || score > best.score) best = { line, score };
  }
  if (best) return best.line;
  /* No straight line has room (a tight corner): the nearest free squares around the key instead. */
  const step = size + gap, x0 = from.x + (from.w - size) / 2, y0 = from.y + (from.h - size) / 2;
  const reach = Math.ceil(Math.max(screen.w, screen.h) / step);
  const near: { b: Box; d: number }[] = [];
  for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
    const b = { x: x0 + i * step, y: y0 + j * step, w: size, h: size };
    if ((i || j) && free(b)) near.push({ b, d: Math.abs(i) + Math.abs(j) });
  }
  return near.sort((a, b) => a.d - b.d).slice(0, count).map((n) => n.b);
}
