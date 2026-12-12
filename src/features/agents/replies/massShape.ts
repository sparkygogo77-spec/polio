/**
 * 💬 COORDCHAT (J, 12 Dec 2026: "a big geometric shape that splits everytime i adda new note, by color of the font of the
 * shape, then once coordinator is live it starts pulling from that note mass into its thinking"): the geometry of the
 * note mass. One hexagon; each note after the first cuts the largest piece in two, so a new note only ever splits one
 * piece and every other stays where it was. No imports: tests/coordchat.mjs runs it under Node.
 */
export type Pt = readonly [number, number];
export interface Cut { points: Pt[]; mid: Pt; area: number }

export const MASS_W = 200, MASS_H = 100;
/** A flat hexagon in a 200 by 100 box. */
const HEX: Pt[] = [[2, 50], [34, 3], [166, 3], [198, 50], [166, 97], [34, 97]];

export function areaOf(p: readonly Pt[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const [x, y] = p[i]!, [u, v] = p[(i + 1) % p.length]!; a += x * v - u * y; }
  return Math.abs(a) / 2;
}
const midOf = (p: readonly Pt[]): Pt => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

/** The part of convex `p` on the side of the line through `c` where (dx, dy) points. */
function half(p: readonly Pt[], c: Pt, dx: number, dy: number): Pt[] {
  const side = (q: Pt) => (q[0] - c[0]) * dx + (q[1] - c[1]) * dy, out: Pt[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!, s = side(a), t = side(b);
    if (s >= 0) out.push(a);
    if ((s > 0 && t < 0) || (s < 0 && t > 0)) { const k = s / (s - t); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
  }
  return out;
}

/** `n` pieces, in the order the notes came: piece k is note k's. */
export function cutMass(n: number): Cut[] {
  const out: Pt[][] = n > 0 ? [HEX] : [];
  while (out.length < n) {
    let big = 0;
    for (let i = 1; i < out.length; i++) if (areaOf(out[i]!) > areaOf(out[big]!) + 0.01) big = i;
    const p = out[big]!, c = midOf(p);
    /* Across its long side, leaning one way then the other, so the pieces read as a cut stone and not a grid. */
    const w = Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0])), h = Math.max(...p.map((q) => q[1])) - Math.min(...p.map((q) => q[1]));
    const lean = (out.length % 2 ? 1 : -1) * 0.38, turn = w >= h ? lean : Math.PI / 2 + lean;
    const dx = Math.cos(turn), dy = Math.sin(turn);
    out[big] = half(p, c, -dx, -dy);
    out.push(half(p, c, dx, dy));
  }
  return out.map((points) => ({ points, mid: midOf(points), area: areaOf(points) }));
}

/** How tall the mass stands (px): big while the notes wait for the coordinator, small beside its words once it works. */
export const massHeight = (n: number, busy: boolean): number => (n <= 0 ? 0 : busy ? 56 : Math.min(170, 70 + n * 12));

/** The order of pieces after `live` changed: read ones leave their gap, a new note closes the gaps, none left starts over. */
export function nextOrder(was: readonly string[], live: readonly string[]): string[] {
  const now = new Set(live), had = new Set(was), fresh = live.filter((id) => !had.has(id));
  if (!live.length) return [];
  return fresh.length ? [...was.filter((id) => now.has(id)), ...fresh] : [...was];
}

/** The last of each run of log lines, with how many stand folded before it; every other line as it is (-1: folded away). */
export function foldLogs(who: readonly string[]): number[] {
  const out: number[] = new Array(who.length).fill(0);
  let run = 0;
  who.forEach((w, i) => { if (w !== "log") { run = 0; return; } if (who[i + 1] === "log") { out[i] = -1; run++; } else { out[i] = run; run = 0; } });
  return out;
}
