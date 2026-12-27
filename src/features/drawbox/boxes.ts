/**
 * 🔲 DRAWBOX (J, 6 Dec 2026: "i want to click an epicenter and from the center i drag … a draggable rectangle actually
 * that i can round, or so i can prompt the icon i want within its space and what its animated like or how many
 * iterations … make boxes on boxes … but make it not too cluttered").
 *
 * The pure part: boxes drawn from their centre, rounded, nested, snapped, and the `drawbox` press they make.
 * No imports, so `tests/drawbox.mjs` runs it with plain Node.
 */

export type Look = { fill: string; edge: string; ink: string };
export type DBox = {
  id: number;
  /** The box it was drawn inside (boxes on boxes), or null for a top box. */
  parent: number | null;
  /** Screen pixels. */
  x: number; y: number; w: number; h: number;
  /** 0 square corners … 1 fully round (a circle when w = h, a pill otherwise). */
  round: number;
  prompt: string;
  /** How many attempts the chat makes for this box: 1 to 6. */
  iterations: number;
  /** The look of what it was drawn over, or J's own once he picks a colour (`custom`). */
  look: Look;
  custom: boolean;
  /** What was under its centre when drawn (a short name for the chat). */
  under?: Under;
};
export type Under = { tag: string; name?: string; attr?: string; text?: string };
export type Where = { surface: "sandbox" | "board" | "builder"; page: string; workspace?: string; owner?: string; panel?: string };

export const GRID = 8;
export const MIN = 16;
export const MAX_BOXES = 40;
export const MAX_ITER = 6;

export const snap = (v: number, origin = 0, g = GRID) => origin + Math.round((v - origin) / g) * g;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A box grown from the epicentre `c` out to the pointer `p`: the pointer is a corner, the centre stays put. The centre
 *  and the half sizes both snap to the grid (from the parent's corner), so every edge lands on the parent's grid
 *  (🔲 DRAWSNAP, 9 Dec: a half-grid centre left the corner 4 px off); inside a parent it is held inside it. */
export function fromCentre(c: readonly [number, number], p: readonly [number, number], parent?: Pick<DBox, "x" | "y" | "w" | "h"> | null, g = GRID): Pick<DBox, "x" | "y" | "w" | "h"> {
  const ox = parent ? parent.x : 0, oy = parent ? parent.y : 0;
  let cx = snap(c[0], ox, g), cy = snap(c[1], oy, g);
  let hw = Math.max(g, Math.round(Math.abs(p[0] - c[0]) / g) * g), hh = Math.max(g, Math.round(Math.abs(p[1] - c[1]) / g) * g);
  if (parent) {
    /* Room for at least one grid step on each side of the centre, the far edge counted on the parent's grid. */
    const rx = ox + Math.floor(parent.w / g) * g, by = oy + Math.floor(parent.h / g) * g;
    if (rx - ox >= 2 * g) cx = clamp(cx, ox + g, rx - g);
    if (by - oy >= 2 * g) cy = clamp(cy, oy + g, by - g);
    hw = Math.min(hw, Math.max(g, Math.min(cx - ox, rx - cx)));
    hh = Math.min(hh, Math.max(g, Math.min(cy - oy, by - cy)));
  }
  return { x: cx - hw, y: cy - hh, w: hw * 2, h: hh * 2 };
}

/** The corner radius in pixels for a roundness of 0 … 1. */
export const radiusOf = (b: Pick<DBox, "w" | "h" | "round">) => Math.round(clamp(b.round, 0, 1) * Math.min(b.w, b.h) / 2);
/** Roundness from the round handle dragged `d` pixels in from the top-right corner. */
export const roundFrom = (b: Pick<DBox, "w" | "h">, d: number) => Number(clamp(d / (Math.min(b.w, b.h) / 2 || 1), 0, 1).toFixed(3));
export const isCircle = (b: Pick<DBox, "w" | "h" | "round">) => b.round >= 0.999 && Math.abs(b.w - b.h) <= 1;

export const inside = (p: readonly [number, number], b: Pick<DBox, "x" | "y" | "w" | "h">) => p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h;
/** The deepest box holding the point: a new box drawn there nests in it. */
export function boxAt(boxes: readonly DBox[], p: readonly [number, number]): DBox | null {
  let best: DBox | null = null, bestDepth = -1;
  for (const b of boxes) { if (!inside(p, b)) continue; const d = depthOf(boxes, b.id); if (d > bestDepth) { best = b; bestDepth = d; } }
  return best;
}
export function depthOf(boxes: readonly DBox[], id: number): number {
  let d = 0, b = boxes.find((x) => x.id === id);
  while (b && b.parent !== null && d < 20) { b = boxes.find((x) => x.id === b!.parent); d++; }
  return d;
}
export const childrenOf = (boxes: readonly DBox[], id: number | null) => boxes.filter((b) => b.parent === id);
/** A box and every box inside it, for delete and move. */
export function familyOf(boxes: readonly DBox[], id: number): number[] {
  const out = [id];
  for (let i = 0; i < out.length; i++) for (const c of boxes) if (c.parent === out[i] && !out.includes(c.id)) out.push(c.id);
  return out;
}

/** The boxes that stay after `sent` went: any drawn or changed while it was on its way. One whose outer box went stands on its own. */
export function boxesLeft(now: readonly DBox[], sent: readonly DBox[]): DBox[] {
  const went = new Map(sent.map((b) => [b.id, b]));
  const left = now.filter((b) => { const s = went.get(b.id); return !s || (s !== b && JSON.stringify(s) !== JSON.stringify(b)); });
  const ids = new Set(left.map((b) => b.id));
  return left.map((b) => (b.parent !== null && !ids.has(b.parent) ? { ...b, parent: null } : b));
}
/** What a key does while the tool is on, or null when it is not this tool's key. */
export function boxKey(key: string, typing: boolean, picked: number | null): "blur" | "close" | "delete" | null {
  if (key === "Escape") return typing ? "blur" : "close";
  return (key === "Delete" || key === "Backspace") && !typing && picked !== null ? "delete" : null;
}

/** Move a box (and its children with it) by dx, dy, snapped, held inside its parent. */
export function moveBy(boxes: readonly DBox[], id: number, from: Pick<DBox, "x" | "y">, dx: number, dy: number): DBox[] {
  const b = boxes.find((x) => x.id === id);
  if (!b) return [...boxes];
  const p = b.parent === null ? null : boxes.find((x) => x.id === b.parent) ?? null;
  let nx = snap(from.x + dx, p ? p.x : 0), ny = snap(from.y + dy, p ? p.y : 0);
  if (p) { nx = clamp(nx, p.x, p.x + p.w - b.w); ny = clamp(ny, p.y, p.y + p.h - b.h); }
  const mx = nx - b.x, my = ny - b.y;
  if (!mx && !my) return [...boxes];
  const fam = familyOf(boxes, id);
  return boxes.map((x) => (fam.includes(x.id) ? { ...x, x: x.x + mx, y: x.y + my } : x));
}
/** Resize from the bottom-right corner, snapped, never smaller than its children nor bigger than its parent. */
export function sizeTo(boxes: readonly DBox[], id: number, p: readonly [number, number]): DBox[] {
  const b = boxes.find((x) => x.id === id);
  if (!b) return [...boxes];
  const par = b.parent === null ? null : boxes.find((x) => x.id === b.parent) ?? null;
  let r = snap(p[0], b.x), bt = snap(p[1], b.y);
  for (const c of childrenOf(boxes, id)) { r = Math.max(r, c.x + c.w); bt = Math.max(bt, c.y + c.h); }
  if (par) { r = Math.min(r, par.x + par.w); bt = Math.min(bt, par.y + par.h); }
  const w = Math.max(MIN, r - b.x), h = Math.max(MIN, bt - b.y);
  return boxes.map((x) => (x.id === id ? { ...x, w, h } : x));
}

/** Boxes numbered in reading order: each top box, then the boxes inside it, depth first. */
export function ordered(boxes: readonly DBox[]): DBox[] {
  const out: DBox[] = [];
  const walk = (parent: number | null) => {
    for (const b of [...childrenOf(boxes, parent)].sort((a, c) => a.y - c.y || a.x - c.x)) { out.push(b); walk(b.id); }
  };
  walk(null);
  return out;
}

const shapeWord = (b: DBox) => (isCircle(b) ? "circle" : b.round >= 0.999 ? "pill" : b.round > 0 ? `rounded rectangle (corners ${radiusOf(b)} px)` : "rectangle");

/** One plain line per box, for the press row and the fallback mark-up. */
export function lineOf(b: DBox, n: number, parentN: number | null, view: { w: number; h: number }): string {
  const pct = (v: number, of: number) => `${Math.round((v / (of || 1)) * 100)}%`;
  const at = `${b.w}×${b.h} px ${shapeWord(b)} at ${pct(b.x + b.w / 2, view.w)} across, ${pct(b.y + b.h / 2, view.h)} down`;
  const inBox = parentN ? `, inside box ${parentN}` : "";
  const ask = b.prompt.trim() ? `: "${b.prompt.trim()}"` : ": (no words: build what fits here)";
  return `Box ${n}${inBox}, ${at}${ask}; ${b.iterations} attempt${b.iterations === 1 ? "" : "s"}`;
}

/** The `drawbox` press: where it was drawn, every box (place, size, roundness, nesting, look, prompt, attempts). */
export function pressOf(boxes: readonly DBox[], where: Where, view: { w: number; h: number }, note = "", picture?: { mime: string; data: string } | null): Record<string, unknown> {
  const list = ordered(boxes).slice(0, MAX_BOXES);
  const nOf = new Map(list.map((b, i) => [b.id, i + 1]));
  const rows = list.map((b) => {
    const n = nOf.get(b.id)!;
    const par = b.parent === null ? null : list.find((x) => x.id === b.parent) ?? null;
    const of = par ?? { x: 0, y: 0, w: view.w, h: view.h };
    const f = (v: number, d: number) => Number(((v) / (d || 1)).toFixed(4));
    return {
      n, parent: par ? nOf.get(par.id)! : null, depth: depthOf(boxes, b.id),
      box: { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) },
      /* Where it sits in its parent (or the screen) as fractions, so a chat can build it at any size. */
      inParent: { x: f(b.x - of.x, of.w), y: f(b.y - of.y, of.h), w: f(b.w, of.w), h: f(b.h, of.h) },
      round: b.round, radius: radiusOf(b), shape: isCircle(b) ? "circle" : b.round >= 0.999 ? "pill" : b.round > 0 ? "rounded" : "rectangle",
      look: b.look, customLook: b.custom,
      prompt: b.prompt.trim(), iterations: clamp(Math.round(b.iterations) || 1, 1, MAX_ITER),
      children: childrenOf(list, b.id).map((c) => nOf.get(c.id)!),
      ...(b.under ? { under: b.under } : {}),
      line: lineOf(b, n, par ? nOf.get(par.id)! : null, view),
    };
  });
  const attempts = rows.reduce((m, r) => Math.max(m, r.iterations), 1);
  return {
    kind: "drawbox", target: where.owner || "coordinator",
    ...(note.trim() ? { note: note.trim() } : {}),
    where, view: { w: view.w, h: view.h, page: where.page },
    boxes: rows, attempts,
    lines: rows.map((r) => r.line),
    ...(picture ? { picture } : {}),
  };
}

/** The same boxes as an ordinary Mark up press (one area per box), for a Helper that does not know `drawbox` yet. */
export function fallbackOf(press: Record<string, unknown>): Record<string, unknown> {
  const rows = (press.boxes ?? []) as { box: { x: number; y: number; w: number; h: number }; line: string }[];
  const where = press.where as Where;
  const head = `🔲 Draw box (${where.surface}${where.panel ? `, ${where.panel}` : ""}): build what each box asks, in that place, as a round of ${press.attempts as number} attempt${press.attempts === 1 ? "" : "s"}.`;
  return {
    kind: "markup", target: press.target,
    note: [head, typeof press.note === "string" ? press.note : "", ...((press.lines ?? []) as string[])].filter(Boolean).join("\n"),
    view: press.view,
    edits: rows.map((r) => ({ kind: "area", box: r.box, words: r.line, targets: [], after: [] })),
    ...(press.picture ? { picture: press.picture } : {}),
    drawbox: true,
  };
}
