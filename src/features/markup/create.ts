/**
 * ✏️ MARKCREATE (J, 7 Dec 2026, 21:17: "give me a new create option from within markup where I can draw a space for a
 * new item and draw within it, a draggable rectangle i can recolor before later texture revisions/rim design").
 *
 * A Create mark is a rectangle J drags out where a new item should go: he draws inside it (the ink stays inside),
 * drags it by its top bar, sizes it by its corner and recolours it from the colour spectrum on the tool row. It is
 * sent with the rest of the mark-up as one edit: "New item here", its box, its colour and what he drew in it.
 *
 * Nothing of the page is in here, so a check can run it on its own (tests/markcreate.mjs).
 */
type Pt = [number, number];
type Box = { x: number; y: number; w: number; h: number };

/** The colour a new rectangle starts with: a soft violet that reads on the Builder's dark and light parts alike. */
export const CREATE_FILL = "#8f6bff";
/** Smaller than this (either side) a dragged rectangle is a slip, not a space: it is not kept. */
export const CREATE_MIN = 12;

/** A colour on the spectrum: `t` 0..1 runs the hues round (red → yellow → green → cyan → blue → magenta → red). */
export function hueHex(t: number, s = 0.78, l = 0.6): string {
  const h = (((t % 1) + 1) % 1) * 360;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  const hex = (v: number) => Math.round(v * 255).toString(16).padStart(2, "0");
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}
/** The spectrum's own gradient (left to right), for the strip J picks from. */
export const SPECTRUM = `linear-gradient(to right, ${[0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1].map((t) => hueHex(t)).join(", ")})`;
/** Beside the spectrum: white, a mid grey and black, for an item that is not a colour. */
export const NEUTRALS = ["#ffffff", "#8a8a96", "#111116"] as const;

/** A rectangle from the press to the pointer, either way round, in whole pixels. */
export function dragBox(a: Pt, b: Pt): Box {
  return { x: Math.round(Math.min(a[0], b[0])), y: Math.round(Math.min(a[1], b[1])), w: Math.round(Math.abs(b[0] - a[0])), h: Math.round(Math.abs(b[1] - a[1])) };
}
export const bigEnough = (b: Box) => b.w >= CREATE_MIN && b.h >= CREATE_MIN;
export const inside = (b: Box, [x, y]: Pt) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
/** A point held to the rectangle's inside, so ink drawn past an edge runs along it. */
export const clampTo = (b: Box, [x, y]: Pt): Pt => [Math.max(b.x, Math.min(b.x + b.w, x)), Math.max(b.y, Math.min(b.y + b.h, y))];
/** The topmost rectangle (the last made) under a point. */
export function createAt<T extends { kind: string; box?: Box }>(edits: readonly T[], at: Pt): T | undefined {
  for (let i = edits.length - 1; i >= 0; i--) { const e = edits[i]!; if (e.kind === "create" && e.box && inside(e.box, at)) return e; }
  return undefined;
}

/** The rectangle moved by (dx, dy), its ink with it. */
export function shiftCreate<T extends { box: Box; ink: Pt[][] }>(c: T, dx: number, dy: number): T {
  return { ...c, box: { ...c.box, x: c.box.x + dx, y: c.box.y + dy }, ink: c.ink.map((s) => s.map(([x, y]) => [x + dx, y + dy] as Pt)) };
}
/** The rectangle sized from its top-left corner (`to` is the new bottom-right); its ink scales with it. */
export function sizeCreate<T extends { box: Box; ink: Pt[][] }>(c: T, to: Pt): T {
  const w = Math.max(CREATE_MIN, Math.round(to[0] - c.box.x)), h = Math.max(CREATE_MIN, Math.round(to[1] - c.box.y));
  const kx = w / Math.max(1, c.box.w), ky = h / Math.max(1, c.box.h);
  return { ...c, box: { ...c.box, w, h }, ink: c.ink.map((s) => s.map(([x, y]) => [c.box.x + (x - c.box.x) * kx, c.box.y + (y - c.box.y) * ky] as Pt)) };
}

/** The colour's plain name, so a chat reads "violet" and not only a hex. */
export function colourName(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!m) return hex;
  const [r, g, b] = [m[1], m[2], m[3]].map((v) => parseInt(v!, 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d < 0.08) return l > 0.85 ? "white" : l < 0.15 ? "black" : "grey";
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const names: [number, string][] = [[15, "red"], [40, "orange"], [65, "yellow"], [160, "green"], [200, "cyan"], [250, "blue"], [290, "violet"], [335, "pink"], [360, "red"]];
  return names.find(([top]) => h < top)![1];
}

/** The words a chat reads for a Create mark (no number, no note: `editWords` adds those). */
export function createWords(c: { box: Box; fill: string; ink: Pt[][] }, under: string): string {
  const drawn = c.ink.length ? `, with ${c.ink.length} ${c.ink.length === 1 ? "stroke" : "strokes"} drawn inside it` : ", empty inside";
  return `New item here: a ${colourName(c.fill)} (${c.fill}) rectangle, ${Math.round(c.box.w)} × ${Math.round(c.box.h)} on screen${under ? `, over ${under}` : ""}${drawn}. Its look, texture and rim come later`;
}
