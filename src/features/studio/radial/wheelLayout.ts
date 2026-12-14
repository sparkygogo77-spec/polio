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

export interface Box { x: number; y: number; w: number; h: number }
/**
 * 🎡 PARTWHEEL (J, 13 Dec: "it is supposed to open OFF whatever i am clicking on especially not directly over it, thats why the
 * missing 1/4th square or toggled circle quadrant was faced inward"): where the wheel stands beside `thing`. The thing sits in
 * the empty quarter, its corner by the wheel's middle; with no room for that, the wheel stands clear of it on one side, the
 * empty quarter still toward it. `lock` is the way he set it to face: kept wherever that has room.
 */
export function offSpot(thing: Box, win: { w: number; h: number }, reach: number, lock: Quad | null, gap = 12): { spot: XY; empty: Quad } {
  const t = { l: thing.x - gap, t: thing.y - gap, r: thing.x + thing.w + gap, b: thing.y + thing.h + gap }, cx = thing.x + thing.w / 2, cy = thing.y + thing.h / 2, m = reach + 8;
  const fit = (p: XY) => ({ x: Math.round(win.w < 2 * m ? win.w / 2 : Math.max(m, Math.min(win.w - m, p.x))), y: Math.round(win.h < 2 * m ? win.h / 2 : Math.max(m, Math.min(win.h - m, p.y))) });
  const over = (s: XY, e: Quad) => { let n = 0; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const dx = thing.x + (thing.w * i) / 8 - s.x, dy = thing.y + (thing.h * j) / 8 - s.y; if (Math.abs(dx) < reach + gap / 2 && Math.abs(dy) < reach + gap / 2 && quadOf(dx, dy) !== e) n++; } return n; };
  let best: { spot: XY; empty: Quad; cost: number } | null = null;
  const look = (p: XY, e: Quad, extra: number) => {
    const spot = fit(p), away = quadOf(cx - spot.x, cy - spot.y) === e ? 0 : 400;
    const cost = over(spot, e) * 1000 + away + extra + Math.hypot(spot.x - cx, spot.y - cy) + (lock !== null && lock !== e ? 600 : 0) + (quadOf(win.w / 2 - spot.x, win.h / 2 - spot.y) === e ? 0 : 8);
    if (!best || cost < best.cost) best = { spot, empty: e, cost };
  };
  for (const e of [0, 1, 2, 3] as const) {
    const right = e < 2, down = e === 1 || e === 2;
    look({ x: right ? t.l : t.r, y: down ? t.t : t.b }, e, 0);
    look({ x: cx + (right ? -reach / 2 : reach / 2), y: down ? t.t - reach : t.b + reach }, e, 60);
    look({ x: right ? t.l - reach : t.r + reach, y: cy + (down ? -reach / 2 : reach / 2) }, e, 60);
  }
  return { spot: best!.spot, empty: best!.empty };
}
/** Settings that do not fit a slice stand outside the wheel, on the side away from the thing, so neither is covered. */
export function plateOff(thing: Box, spot: XY, reach: number, w: number, h: number, win: { w: number; h: number }): { x: number; y: number; maxH: number } {
  const tall = Math.min(h, win.h - 16), g = 14, hit = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const wheel = { x: spot.x - reach, y: spot.y - reach, w: 2 * reach, h: 2 * reach };
  const spots = [[spot.x - reach - g - w, spot.y - tall / 2], [spot.x + reach + g, spot.y - tall / 2], [spot.x - w / 2, spot.y - reach - g - tall], [spot.x - w / 2, spot.y + reach + g]].map(([x, y]) => {
    const p = { x: Math.max(8, Math.min(win.w - w - 8, x!)), y: Math.max(8, Math.min(win.h - tall - 8, y!)), w, h: tall };
    return { ...p, cost: hit(p, wheel) * 2 + hit(p, thing) };
  });
  const p = spots.reduce((a, b) => (b.cost < a.cost ? b : a));
  return { x: Math.round(p.x), y: Math.round(p.y), maxH: win.h - 16 };
}
