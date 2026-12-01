/**
 * 🎬 SIMONE part 4 (J's mark on crab2_r2_biomech at 7.75 s, 1 Dec 20:30: "the wall shatter should be instant on collision
 * with the crab, blowing and knocking the blocks away"): the rules, import-free (tests/simone.mjs runs them in Node).
 *
 * A model's loose blocks are its nodes named `…_chunk_…` (🦀 CRAB2's `crab_chunk_wall_00` … `_33`), except a prey's
 * pieces (fish, bite, meat), which keep their baked tear. The file's own crumble is not waited for: the frame any part
 * of the creature (or a block already flying) touches a block, that block is thrown away from the touch, up and
 * spinning, falls at Minecraft's pace and settles on the floor; its neighbours get knocked on, a little softer.
 */
export type Vec = [number, number, number];

/** A block that crumbles on touch: `_chunk_` in its name, and not a prey's piece. */
export function isLooseBlock(name: string): boolean {
  return /_chunk_/i.test(name) && !/fish|bite|meat|flesh|prey/i.test(name);
}

/** Blocks per second² (Minecraft falling blocks are about 32; a little softer so the burst reads). */
export const GRAVITY = 24;

/** How a block is thrown: away from the touch (sideways mostly), up, a spin; `power` 1 for a hit, less for a knock-on. */
export function throwFrom(center: Vec, touch: Vec, power: number, rand: () => number): { v: Vec; spin: Vec } {
  let dx = center[0] - touch[0], dz = center[2] - touch[2];
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) { const a = rand() * Math.PI * 2; dx = Math.cos(a); dz = Math.sin(a); } else { dx /= len; dz /= len; }
  const speed = (7 + rand() * 5) * power;
  const up = (4 + rand() * 4) * power;
  const s = () => (rand() * 2 - 1) * 9 * power;
  return { v: [dx * speed + (rand() - 0.5) * 2, up, dz * speed + (rand() - 0.5) * 2], spin: [s(), s(), s()] };
}

/** One step of a flying block: gravity, then the floor (it bounces low, slides, then rests). Returns whether it still moves. */
export function fly(p: Vec, v: Vec, spin: Vec, dt: number, floor: number, half: number): boolean {
  v[1] -= GRAVITY * dt;
  p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
  if (p[1] - half <= floor) {
    p[1] = floor + half;
    if (v[1] < 0) v[1] = Math.abs(v[1]) > 3 ? -v[1] * 0.3 : 0;
    const keep = Math.max(0, 1 - 6 * dt);
    v[0] *= keep; v[2] *= keep;
    for (let i = 0; i < 3; i++) spin[i] = spin[i]! * keep;
  }
  return Math.hypot(v[0], v[1], v[2]) > 0.05 || p[1] - half > floor + 1e-3;
}

/** Boxes as [min, max]; true when they overlap (a small reach counts as touching). */
export function touches(a: [Vec, Vec], b: [Vec, Vec], reach = 0.05): boolean {
  for (let i = 0; i < 3; i++) if (a[0][i]! > b[1][i]! + reach || b[0][i]! > a[1][i]! + reach) return false;
  return true;
}

/** The clip went back to its start (looped or was scrubbed back): the wall stands again. */
export const wentBack = (was: number, now: number) => now < was - 0.05;

/** A seeded random (the same burst for the same take), so a replay looks the same. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
