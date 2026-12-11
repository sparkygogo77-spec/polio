/**
 * 🗺 MAP2 (J, 6 Dec: "i also want the map to rotate based on my view with me in the center and it including the entire size
 * of the generated world, but the block pattern under it to be accurate but overlayed by the dominance colors, … icons for
 * each, sized appropriately but none too small"): the map's maths, import-free of the browser so `tests/map2.mjs` runs it.
 *
 *   heading   which way the camera looks (radians, 0 = along +z, as `atan2(dx, dz)`); the map turns so that way is UP
 *   centre    the camera's own spot: you are in the middle of the map
 *   scale     pixels per metre: the whole world fits whatever the heading (the farthest corner is the radius)
 */
import { CHUNK, blockAt, COLOURS, heightAt, treesOf, waterAt, type Ground } from "../terrain.ts";

/** The generated ground's square, in metres (x0..x1, z0..z1). */
export type Rect = { x0: number; z0: number; x1: number; z1: number };
/** How the map looks at the world: where the viewer stands, which way is up, pixels per metre, the map's size in pixels. */
export type View = { x: number; z: number; heading: number; k: number; size: number };

/** The fewest pixels an icon is ever drawn at (its longer side). */
export const ICON_FLOOR = 18;

/** The camera's heading from its position and what it looks at. */
export function headingOf(cam: { x: number; z: number; tx: number; tz: number }): number { return Math.atan2(cam.tx - cam.x, cam.tz - cam.z); }

/** The farthest any corner of the world is from a spot. */
export function reach(r: Rect, x: number, z: number): number {
  let m = 0;
  for (const [a, b] of corners(r)) m = Math.max(m, Math.hypot(a - x, b - z));
  return m;
}
export function corners(r: Rect): [number, number][] { return [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]]; }

/**
 * 🧩 CPANELLEFT (J, 8 Dec: "make the map fil the whole box or make the box shrink only to the generated map"): the world
 * fills the whole box at every heading, no dark border. The box's corners reach `size/2·√2` px from its middle, so that
 * circle is kept inside the world's square: at `zoom` 1 it is the world's own inner circle (the map sits on the world's
 * middle and your arrow moves over it); at 2 and 4 the map follows you and stops at the world's edge, where the arrow
 * leaves the middle. `x, z` is the map's middle; where you stand is `project(v, cam.x, cam.z)`.
 */
export function viewOf(r: Rect, cam: { x: number; z: number; tx: number; tz: number }, size: number, zoom = 1): View {
  const w = r.x1 - r.x0, h = r.z1 - r.z0, half = Math.max(0.5, Math.min(w, h) / 2), z = Math.max(1, zoom);
  const k = ((size / 2) * Math.SQRT2 * z) / half, rw = half / z;
  const clamp = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)));
  return { x: clamp(cam.x, r.x0 + rw, r.x1 - rw), z: clamp(cam.z, r.z0 + rw, r.z1 - rw), heading: headingOf(cam), k, size };
}

/** Where a spot of the world lands on the map: the map's middle at (v.x, v.z), the way the viewer looks UP. */
export function project(v: View, x: number, z: number): [number, number] {
  const dx = x - v.x, dz = z - v.z, s = Math.sin(v.heading), c = Math.cos(v.heading);
  /* forward = (s, c); screen right = (-c, s) (looking along +z, right is -x). */
  const right = dx * -c + dz * s, ahead = dx * s + dz * c;
  return [v.size / 2 + right * v.k, v.size / 2 - ahead * v.k];
}
/** The same turn as an SVG matrix for a group drawn in world metres. */
export function matrixOf(v: View): string {
  const s = Math.sin(v.heading), c = Math.cos(v.heading), k = v.k;
  return `matrix(${-k * c} ${-k * s} ${k * s} ${-k * c} ${v.size / 2} ${v.size / 2}) translate(${-v.x} ${-v.z})`;
}
/** Which way a creature faces on the map, in degrees clockwise from up. */
export function turnOn(v: View, heading: number): number { return ((v.heading - heading) * 180) / Math.PI; }

/** An icon's side in pixels: its body's real size at the map's scale, never under the floor. */
export function iconSide(v: View, r: number, floor = ICON_FLOOR): number { return Math.max(floor, 2 * r * v.k); }

/** The top block colours, as seen from above. */
export const TOP = { ...COLOURS, water: "#3a74c9", leaves: "#3f7d2b" } as const;
export type Top = keyof typeof TOP;

/** What a column looks like from above: its top block, water over it (deeper = bluer) and leaves over that. */
export function topOf(ground: Ground, x: number, z: number, seed = 5, leafy?: Set<string>): { kind: Top; colour: string } {
  const bx = Math.floor(x), bz = Math.floor(z);
  if (leafy?.has(bx + "," + bz)) return { kind: "leaves", colour: TOP.leaves };
  const bed = COLOURS[blockAt(ground, bx, bz, seed)];
  const w = waterAt(ground, bx, bz, seed);
  if (w === null) return { kind: blockAt(ground, bx, bz, seed), colour: bed };
  const depth = Math.max(0, w - heightAt(ground, bx, bz, seed));
  return { kind: "water", colour: mix(bed, TOP.water, Math.min(0.92, 0.5 + depth * 0.06)) };
}
function mix(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = (i: number) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, "0");
  return `#${c(0)}${c(1)}${c(2)}`;
}

/** The columns under a tree's leaves in the chunks of a rect (the canopy hides the ground). */
export function leafColumns(ground: Ground, r: Rect, seed = 5): Set<string> {
  const out = new Set<string>();
  for (let cx = Math.floor(r.x0 / CHUNK); cx * CHUNK < r.x1; cx++) for (let cz = Math.floor(r.z0 / CHUNK); cz * CHUNK < r.z1; cz++)
    for (const t of treesOf(ground, cx, cz, seed)) for (const [x, , z] of t.leaves) out.add(x + "," + z);
  return out;
}

/** The whole world's top-down picture as raw RGBA, one pixel per block (width = x1 - x0). */
export function paintTop(ground: Ground, r: Rect, seed = 5): { w: number; h: number; data: Uint8ClampedArray } {
  const w = Math.round(r.x1 - r.x0), h = Math.round(r.z1 - r.z0), data = new Uint8ClampedArray(w * h * 4), leafy = leafColumns(ground, r, seed);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const col = topOf(ground, r.x0 + i, r.z0 + j, seed, leafy).colour, o = (j * w + i) * 4;
    data[o] = parseInt(col.slice(1, 3), 16); data[o + 1] = parseInt(col.slice(3, 5), 16); data[o + 2] = parseInt(col.slice(5, 7), 16); data[o + 3] = 255;
  }
  return { w, h, data };
}

/** A square of the world as the map's frame for the dominance grid (so the grid covers the same ground as the blocks). */
export function frameOfRect(r: Rect): { cx: number; cz: number; span: number } {
  return { cx: (r.x0 + r.x1) / 2, cz: (r.z0 + r.z1) / 2, span: Math.max(r.x1 - r.x0, r.z1 - r.z0) };
}
