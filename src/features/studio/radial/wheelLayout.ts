/**
 * 🎡 WHEELBACK (J, 12 Dec 2026: "i want the original wheel i had, the 4 quadrant wheel with another wheel as options within
 * those options"; "open around the opened spot [not] far from your cursor with the empty quadrant toward the cursor depending
 * on its orientation around the epicenter of the click"): where everything stands on the quadrant wheel. Pure, no imports, for
 * a check with node. Quadrants run clockwise from straight up: 0 top right, 1 bottom right, 2 bottom left, 3 top left.
 */
export type Quad = 0 | 1 | 2 | 3;
export interface XY { x: number; y: number }
/** A slice, in turns (clockwise from straight up). `inner` is the band by the middle, `outer` the block past it, `whole` both. */
export interface Slice { id: string; from: number; to: number; band: "inner" | "outer" | "whole"; quad: Quad }

export const quadOf = (dx: number, dy: number): Quad => (dx >= 0 ? (dy < 0 ? 0 : 1) : dy >= 0 ? 2 : 3);
/** The quadrant above or below it, and the one beside it. */
export const overOf = (q: Quad): Quad => ([1, 0, 3, 2] as const)[q];
export const besideOf = (q: Quad): Quad => ([3, 2, 1, 0] as const)[q];
export const acrossOf = (q: Quad): Quad => ([2, 3, 0, 1] as const)[q];

/**
 * The empty quadrant. The wheel opens with the hand in its middle, and the empty quadrant faces the middle of the window (the
 * original rule: that side has the room). Pushed in from an edge, the hand is off the middle: the empty one faces the hand.
 */
export function emptyQuad(hand: XY, spot: XY, win: { w: number; h: number }): Quad {
  const dx = hand.x - spot.x, dy = hand.y - spot.y;
  if (Math.hypot(dx, dy) > 14) return quadOf(dx, dy);
  return quadOf(win.w / 2 - spot.x, win.h / 2 - spot.y);
}

/** Where the wheel's middle goes: on the click, moved only as far as keeps it whole. */
export function wheelSpot(p: XY, win: { w: number; h: number }, reach: number): XY {
  const keep = (v: number, size: number) => (size < 2 * (reach + 8) ? size / 2 : Math.max(reach + 8, Math.min(size - reach - 8, v)));
  return { x: Math.round(keep(p.x, win.w)), y: Math.round(keep(p.y, win.h)) };
}

const cut = (ids: string[], q: Quad, band: Slice["band"]): Slice[] => ids.map((id, i) => ({ id, quad: q, band, from: q / 4 + i / ids.length / 4, to: q / 4 + (i + 1) / ids.length / 4 }));

/**
 * The first wheel: one key has the whole quadrant over or under the empty one (Delete's old place, now the crosshair); the rest
 * share the other two, the main ones in the outer block and the small ones in the inner band.
 */
export function firstWheel(keys: readonly { id: string; whole?: boolean; inner?: boolean }[], empty: Quad): Slice[] {
  const whole = keys.find((k) => k.whole), rest = keys.filter((k) => k !== whole);
  const quads: Quad[] = whole ? [besideOf(empty), acrossOf(empty)] : [besideOf(empty), acrossOf(empty), overOf(empty)];
  const out: string[][] = quads.map(() => []), inn: string[][] = quads.map(() => []);
  const deal = (ids: string[], into: string[][]) => { let at = 0; into.forEach((b, i) => { const n = Math.ceil((ids.length - at) / (into.length - i)); b.push(...ids.slice(at, at + n)); at += n; }); };
  deal(rest.filter((k) => !k.inner).map((k) => k.id), out);
  deal(rest.filter((k) => k.inner).map((k) => k.id), inn);
  const slices = quads.flatMap((q, i) => (out[i]!.length && inn[i]!.length ? [...cut(out[i]!, q, "outer"), ...cut(inn[i]!, q, "inner")] : cut(out[i]!.length ? out[i]! : inn[i]!, q, "whole")));
  return whole ? [...slices, ...cut([whole.id], overOf(empty), "whole")] : slices;
}

/** The wheel inside: its options round the other three quadrants, the same one left empty. */
export function insideWheel(ids: readonly string[], empty: Quad): Slice[] {
  const n = ids.length, each = Math.min(0.25, 0.75 / Math.max(1, n)), start = empty / 4 + 0.25 + (0.75 - each * n) / 2;
  return ids.map((id, i) => { const from = start + each * i, to = from + each; return { id, from, to, band: "whole" as const, quad: (Math.floor((((from + to) / 2) % 1) * 4) % 4) as Quad }; });
}

/** The settings' plate, in the empty quadrant with its corner at the middle; null when that quadrant has no room for it. */
export function plateSpot(spot: XY, empty: Quad, w: number, h: number, win: { w: number; h: number }, gap = 9): { x: number; y: number; maxH: number } | null {
  const right = empty < 2, down = empty === 1 || empty === 2;
  const roomX = right ? win.w - 8 - (spot.x + gap) : spot.x - gap - 8, roomY = down ? win.h - 8 - (spot.y + gap) : spot.y - gap - 8;
  if (roomX < w || roomY < Math.min(h, 260)) return null;
  const tall = Math.min(h, roomY);
  return { x: right ? spot.x + gap : spot.x - gap - w, y: down ? spot.y + gap : spot.y - gap - tall, maxH: roomY };
}

/** A value's share of its range, and the value at a share, kept to its step. */
export const shareOf = (v: number, min: number, max: number) => Math.max(0, Math.min(1, (v - min) / (max - min || 1)));
export function valueAt(share: number, min: number, max: number, step: number): number {
  const v = min + Math.round((Math.max(0, Math.min(1, share)) * (max - min)) / step) * step;
  return Number(Math.max(min, Math.min(max, v)).toFixed(4));
}
/** How far along a slice (0 to 1) a point is, seen from the wheel's middle. */
export function alongSlice(dx: number, dy: number, from: number, to: number): number {
  const turn = Math.atan2(dx, -dy) / (Math.PI * 2), mid = (from + to) / 2;
  let off = (((turn - mid) % 1) + 1) % 1;
  if (off > 0.5) off -= 1;
  return Math.max(0, Math.min(1, 0.5 + off / (to - from)));
}
