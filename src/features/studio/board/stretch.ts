/**
 * A BOX STRETCHED BY ITS EDGE TAKES WHAT IS INSIDE WITH IT (📐 STRETCH, J 20
 * Nov 2026: "I want border stretching to allow me to stretch the materials
 * with it so the boxes I want to be able to resize like it was an actual
 * programmed feature, this is how things should move in the builder editor
 * as accurately as possible").
 *
 * A resize used to change one box: a section pulled wider left its rows,
 * words and buttons where they stood, and a picked panel piece pulled taller
 * was an empty frame growing. Here is where everything inside goes instead,
 * as the page's own layout would have put it:
 *
 *   · ACROSS, by the rules a published page already stretches by
 *     (`fluidSite.ts`): the part's flex or grid layout where the capture kept
 *     it (space-between, centre, end, N columns, the one item that fills),
 *     its padding and max-width, else where it stood: across its holder it
 *     grows with it, centred it stays centred, against the right edge it
 *     stays against it, anything else stays with the left. A fixed-size
 *     thing (an icon, a button) is none of the growers, so it keeps its size.
 *   · DOWN, by where it stood (no capture keeps a vertical layout): top to
 *     bottom of its holder it grows with it, most of the height between
 *     small gaps it grows, centred it stays centred, against the foot only
 *     it stays against the foot, anything else stays with the top; what
 *     stood under a part that grew moves down by as much.
 *
 * Pure: boxes in, boxes out, so `tests/stretch.mjs` reads it in node. A
 * picked panel piece does better than rules, it lays its own copy out again
 * (`interface/pick/reflow.ts`); a picture has no layout and scales
 * (`scaled`).
 */
import { fluidParts, type FluidPart, type Len } from "../fluidSite.ts";

export interface Box { x: number; y: number; w: number; h: number }

/** What the rules read of a part: its box, and what the capture kept of its layout. */
export interface StretchPart extends Box {
  id: string;
  /** The recorded page path, when it has one (`from.selector`). */
  selector?: string | null;
  position?: string | null;
  layout?: FluidPart["layout"];
  pad?: FluidPart["pad"];
  edge?: number | null;
  maxw?: number | null;
}

const E = 1.5;
const area = (b: Box) => Math.max(0, b.w) * Math.max(0, b.h);
const inside = (o: Box, i: Box) => i.x >= o.x - 1 && i.y >= o.y - 1 && i.x + i.w <= o.x + o.w + 1 && i.y + i.h <= o.y + o.h + 1 && area(i) < area(o);

/** A CSS length the fluid rules wrote (`calc`, `min`, `max`, px, `100%`), in px where 100% is `full`. */
export function lengthPx(expr: string, full: number): number {
  let i = 0;
  const s = expr.replace(/\s+/g, "");
  const peek = () => s[i] ?? "";
  const list = (): number[] => { const out = [sum()]; while (peek() === ",") { i++; out.push(sum()); } return out; };
  const atom = (): number => {
    if (peek() === "-") { i++; return -atom(); }
    if (peek() === "(") { i++; const v = sum(); i++; return v; }
    const fn = /^(calc|min|max)\(/.exec(s.slice(i));
    if (fn) { i += fn[0].length; const a = list(); i++; return fn[1] === "min" ? Math.min(...a) : fn[1] === "max" ? Math.max(...a) : a[0]!; }
    const num = /^(\d*\.?\d+(?:e-?\d+)?)(px|%)?/.exec(s.slice(i));
    if (!num) { i = s.length; return 0; }
    i += num[0].length;
    return num[2] === "%" ? (parseFloat(num[1]!) / 100) * full : parseFloat(num[1]!);
  };
  const product = (): number => { let v = atom(); while (peek() === "*" || peek() === "/") { const op = s[i++]; const b = atom(); v = op === "*" ? v * b : v / (b || 1); } return v; };
  function sum(): number { let v = product(); while (peek() === "+" || peek() === "-") { const op = s[i++]; const b = product(); v = op === "+" ? v + b : v - b; } return v; }
  return sum();
}

const at = (l: Len, W: number, full: number) => (l.css ? lengthPx(l.css, full) : l.c + l.k * (full - W));

/** The parts `held` holds, each with the nearest of them (or `held`) that holds it. */
function tree(held: StretchPart, all: readonly StretchPart[]): { kids: StretchPart[]; parent: Map<string, StretchPart> } {
  const kids = all.filter((p) => p.id !== held.id && inside(held, p));
  const parent = new Map<string, StretchPart>();
  for (const k of kids) {
    let best = held;
    for (const c of kids) if (c.id !== k.id && inside(c, k) && area(c) < area(best)) best = c;
    parent.set(k.id, best);
  }
  return { kids, parent };
}

const up = (sel: string) => sel.slice(0, Math.max(0, sel.lastIndexOf(" > ")));

/**
 * Where everything `held` holds goes when `held` goes from its own box to
 * `to`. Answers a box for each part that moves or grows (never `held`'s).
 */
export function stretched(held: StretchPart, to: Box, all: readonly StretchPart[]): Map<string, Box> {
  return stretcher(held, all)(to);
}

/** The same, read once for a drag: what holds what and each part's rule do not change while the hand moves. */
export function stretcher(held: StretchPart, all: readonly StretchPart[]): (to: Box) => Map<string, Box> {
  const { kids, parent } = tree(held, all);
  if (!kids.length) return () => new Map();

  /* ---- across: the fluid rules, with `held` as the page ---- */
  const path = new Map<string, string>([[held.id, "body > held"]]);
  const pathOf = (p: StretchPart): string => {
    const had = path.get(p.id);
    if (had) return had;
    const par = parent.get(p.id)!;
    /* The element it sat in is not a part (the board folded it away): said with a hop, so its holder's layout is not read as its own parent's (`fluidSite.ts`, "lost"). */
    const lost = !!par.selector && !!p.selector && up(p.selector) !== par.selector;
    const mine = `${pathOf(par)}${lost ? " > _" : ""} > ${p.id.replace(/[^\w-]/g, "_")}`;
    path.set(p.id, mine);
    return mine;
  };
  const W = Math.max(1, held.w);
  const kidsOf = new Map<string, StretchPart[]>();
  for (const c of kids) { const p = parent.get(c.id)!.id; kidsOf.set(p, [...(kidsOf.get(p) ?? []), c]); }
  /*
   * A BOX'S PADDING, WHERE NONE WAS KEPT (a part drawn by hand, a picked piece's named parts): read off where
   * its parts start and end, as `growToWords.ts#columnRight` reads a column. Without it a title 16 px in from
   * both sides read as "centred, narrower" and kept its width, and an icon 16 px from the right edge read as
   * "nowhere near the edge" and stayed with the left. A part that covers the whole box (its ground) is not
   * what the padding is measured from.
   */
  const padOf = (p: StretchPart): FluidPart["pad"] => {
    if (p.pad) return p.pad;
    const mine = (kidsOf.get(p.id) ?? []).filter((c) => !(Math.abs(c.x - p.x) <= E && Math.abs(p.x + p.w - c.x - c.w) <= E));
    if (!mine.length) return null;
    const edge = Math.max(0, p.edge ?? 0);
    const left = Math.min(...mine.map((c) => c.x - p.x)) - edge, right = Math.min(...mine.map((c) => p.x + p.w - c.x - c.w)) - edge;
    return { left: left > E && left <= 64 ? left : 0, right: right > E && right <= 64 ? right : 0 };
  };
  const fluid = (p: StretchPart): FluidPart => ({
    id: p.id, x: p.x - held.x, y: p.y - held.y, w: p.w, h: p.h, selector: pathOf(p),
    position: p.position === "absolute" ? "absolute" : null, layout: p.layout ?? null, pad: padOf(p), edge: p.edge ?? null,
    maxw: p.id === held.id ? null : p.maxw ?? null,
  });
  const k = fluidParts([fluid(held), ...kids.map(fluid)], W);

  return (to: Box) => {
  const out = new Map<string, Box>();
  const acrossOf = (p: StretchPart): { x: number; w: number } => {
    const f = to.w !== held.w ? k.get(p.id) : null;
    if (!f) return { x: p.x + (to.x - held.x), w: p.w };
    return { x: to.x + at(f.left, W, to.w), w: Math.max(1, at(f.width, W, to.w)) };
  };

  /* ---- down: by where it stood ---- */
  const down = new Map<string, { dy: number; dh: number }>([[held.id, { dy: to.y - held.y, dh: to.h - held.h }]]);
  const place = (P: StretchPart) => {
    const g = down.get(P.id)!;
    const mine = (kidsOf.get(P.id) ?? []).slice().sort((a, b) => a.y - b.y);
    const grew: { c: StretchPart; by: number }[] = [];
    for (const C of mine) {
      const top = C.y - P.y, foot = P.y + P.h - (C.y + C.h);
      let dy = g.dy, dh = 0;
      if (g.dh !== 0) {
        if (Math.abs(top) <= E && Math.abs(foot) <= E) dh = g.dh;
        else if (top <= 24 && foot <= 24 && foot >= -E && C.h > P.h / 2) dh = g.dh;
        else if (Math.abs(top - foot) <= E && top > E) dy += g.dh / 2;
        else if (foot <= 24 && foot >= -E && top > 24 && foot < top / 2) dy += g.dh;
        else {
          /* Under a part that grew, in its column: it moves down by as much. */
          const above = grew.filter((x) => C.y >= x.c.y + x.c.h - E && C.x < x.c.x + x.c.w && C.x + C.w > x.c.x);
          if (above.length) dy += Math.max(...above.map((x) => x.by));
        }
      }
      if (dh !== 0) grew.push({ c: C, by: dh });
      down.set(C.id, { dy, dh });
      place(C);
    }
  };
  place(held);

  for (const c of kids) {
    const a = acrossOf(c), d = down.get(c.id) ?? { dy: 0, dh: 0 };
    const b = { x: Math.round(a.x), y: Math.round(c.y + d.dy), w: Math.max(1, Math.round(a.w)), h: Math.max(1, Math.round(c.h + d.dh)) };
    out.set(c.id, b);
  }
  return out;
  };
}

/** A picture has no layout to stretch: what is laid on it keeps its share of it. */
export function scaled(from: Box, to: Box, layer: Box): Box {
  const kx = to.w / Math.max(1, from.w), ky = to.h / Math.max(1, from.h);
  return { x: Math.round(to.x + (layer.x - from.x) * kx), y: Math.round(to.y + (layer.y - from.y) * ky), w: Math.max(1, Math.round(layer.w * kx)), h: Math.max(1, Math.round(layer.h * ky)) };
}

/** The box a handle pulls `o` to. Shift keeps its shape; Alt pulls both sides, about its middle. */
export function pulled(o: Box, handle: string, dx: number, dy: number, min: { w: number; h: number }, keys: { shift?: boolean; alt?: boolean } = {}): Box {
  const f = keys.alt ? 2 : 1;
  let w = o.w, h = o.h;
  if (handle.includes("e")) w = o.w + dx * f;
  if (handle.includes("w")) w = o.w - dx * f;
  if (handle.includes("s")) h = o.h + dy * f;
  if (handle.includes("n")) h = o.h - dy * f;
  w = Math.max(min.w, w);
  h = Math.max(min.h, h);
  if (keys.shift && o.w > 0 && o.h > 0) {
    const shape = o.w / o.h;
    const acrossLeads = handle.length === 2 ? Math.abs(w - o.w) / o.w >= Math.abs(h - o.h) / o.h : handle === "e" || handle === "w";
    if (acrossLeads) h = Math.max(min.h, w / shape); else w = Math.max(min.w, h * shape);
  }
  let x = o.x, y = o.y;
  if (keys.alt) { x = o.x + (o.w - w) / 2; y = o.y + (o.h - h) / 2; }
  else {
    if (handle.includes("w")) x = o.x + (o.w - w);
    else if (keys.shift && !handle.includes("e")) x = o.x + (o.w - w) / 2;
    if (handle.includes("n")) y = o.y + (o.h - h);
    else if (keys.shift && !handle.includes("s")) y = o.y + (o.h - h) / 2;
  }
  return { x, y, w, h };
}
