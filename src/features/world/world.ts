/**
 * 🌍 ONEWORLD phase 1 (FABLEVIEW's review: "four terrain generators, three walk-and-fly controllers … J asked for
 * 'floating' three times and 'not touching' four times in a day because each fix landed in one engine"): ONE world shape
 * that every drawer, walker, flyer and creature asks. Two makers stand behind it:
 *
 * - `genWorld(ground, seed)`: the endless seeded world (sea with its beach, or land with its lakes; `creatures/terrain.ts`).
 * - `placeWorld(place)`: a real Minecraft place, or a seeded biome place from `creatures/biomegen.ts` (both are `Place`s).
 *
 * Import-free apart from those two import-free files (Node 24 runs this directly; `tests/oneworld.mjs`). No three.js.
 * Coordinates are the sandbox's: y 0 is sea level, a block (x, y, z) fills [x, x+1) × [y, y+1) × [z, z+1), and
 * `heightAt` is the top face of the highest solid block of a column.
 */
import { blockAt as genBlockAt, heightAt as genHeightAt, nearestDry as genNearestDry, nearestWater as genNearestWater, waterAt as genWaterAt, type Ground } from "../creatures/terrain.ts";
import { wetPlant, type Kind, type Place } from "../creatures/place.ts";

/** What fills one block. */
export type Fill = Kind;
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number } | null;

export interface World {
  /** "sea" | "land" for the seeded world; "place" for a real or seeded biome place. */
  readonly kind: Ground | "place";
  readonly seed: number;
  /** The place's id (null for the endless world). */
  readonly place: string | null;
  /** Where the world ends (null: endless). */
  readonly bounds: Bounds;
  /** The ground's top (y of the top face of the highest solid block) over a spot. */
  heightAt(x: number, z: number): number;
  /** The water's top over a spot, or null where it is dry. */
  waterAt(x: number, z: number): number | null;
  /** The block at (x, y, z): a name ("minecraft:stone", "grass", "water", "air"). */
  blockAt(x: number, y: number, z: number): string;
  /** What kind of thing fills the block at (x, y, z). */
  fillAt(x: number, y: number, z: number): Fill;
  /** True where a body cannot pass (a solid block). */
  solid(x: number, y: number, z: number): boolean;
  /** Inside the world (with a margin); always true for the endless one. */
  inside(x: number, z: number, margin?: number): boolean;
  nearestWater(x: number, z: number, deep?: number): [number, number] | null;
  nearestDry(x: number, z: number): [number, number];
}

const fl = Math.floor;

/** The endless seeded world (sea or land) as a World. */
export function genWorld(ground: Ground, seed = 5): World {
  const h = (x: number, z: number) => genHeightAt(ground, fl(x), fl(z), seed);
  const fillAt = (x: number, y: number, z: number): Fill => {
    const top = h(x, z), yy = fl(y);
    if (yy < top) return "solid";
    const w = genWaterAt(ground, x, z, seed);
    return w !== null && yy < Math.ceil(w) ? "water" : "air";
  };
  return {
    kind: ground, seed, place: null, bounds: null,
    heightAt: h,
    waterAt: (x, z) => genWaterAt(ground, x, z, seed),
    fillAt,
    blockAt(x, y, z) {
      const f = fillAt(x, y, z);
      if (f !== "solid") return f;
      const top = genBlockAt(ground, fl(x), fl(z), seed);
      if (fl(y) === h(x, z) - 1) return top;
      return top === "grass" ? "dirt" : top;
    },
    solid: (x, y, z) => fl(y) < h(x, z),
    inside: () => true,
    nearestWater: (x, z, deep = 2) => genNearestWater(ground, x, z, deep, 160, seed),
    nearestDry: (x, z) => genNearestDry(ground, x, z, 120, seed),
  };
}

/** A place (real, or a seeded biome place) as a World. */
export function placeWorld(p: Place, seed = 0): World {
  const cell = (x: number, y: number, z: number): [number, number, number] => [fl(x) + p.ox, fl(y) - p.f.y0 + p.f.sea, fl(z) + p.oz];
  const half = p.half;
  const inside = (x: number, z: number, margin = 2) => { const m = half - margin; return Math.abs(x) < m && Math.abs(z) < m; };
  const spiral = (x: number, z: number, ok: (x: number, z: number) => boolean): [number, number] | null => {
    const R = Math.ceil(half);
    for (let r = 0; r <= R * 2; r++) for (let a = -r; a <= r; a++) for (const [dx, dz] of [[a, -r], [a, r], [-r, a], [r, a]] as const) {
      const px = fl(x) + dx + 0.5, pz = fl(z) + dz + 0.5;
      if (!inside(px, pz, 1)) continue;
      if (ok(px, pz)) return [px, pz];
    }
    return null;
  };
  const w: World = {
    kind: "place", seed, place: p.f.id,
    bounds: { minX: -p.ox, maxX: p.w - p.ox, minZ: -p.oz, maxZ: p.d - p.oz, minY: p.yOf(0), maxY: p.yOf(p.h) },
    heightAt: (x, z) => p.groundAt(x, z),
    waterAt: (x, z) => p.waterAt(x, z),
    fillAt(x, y, z) { const [i, j, k] = cell(x, y, z); return p.kind(i, j, k); },
    blockAt(x, y, z) { const [i, j, k] = cell(x, y, z); return p.name(i, j, k); },
    solid(x, y, z) { const [i, j, k] = cell(x, y, z); return p.kind(i, j, k) === "solid"; },
    inside,
    nearestWater: (x, z, deep = 2) => spiral(x, z, (a, b) => { const t = w.waterAt(a, b); return t !== null && t - w.heightAt(a, b) >= deep; }),
    nearestDry: (x, z) => spiral(x, z, (a, b) => w.waterAt(a, b) === null && inside(a, b, 3)) ?? [0, 0],
  };
  return w;
}

/**
 * A scene that is not blocks (a loaded environment model): its ground and water are asked through two functions (the
 * stage's ray casts). Lets the player walk on any sandbox the same way.
 */
export function looseWorld(ground: (x: number, z: number) => number | null, water: (x: number, z: number) => number | null = () => null): World {
  /* no ground under a spot: -Infinity (the flyer is never pushed up there; a walker stands at 0, as before) */
  const h = (x: number, z: number) => ground(x, z) ?? -Infinity;
  return {
    kind: "land", seed: 0, place: null, bounds: null,
    heightAt: h, waterAt: water,
    fillAt: (x, y, z) => (y < h(x, z) ? "solid" : (water(x, z) ?? -Infinity) > y ? "water" : "air"),
    blockAt(x, y, z) { return this.fillAt(x, y, z); },
    solid: (x, y, z) => y < h(x, z),
    inside: () => true,
    nearestWater: () => null,
    nearestDry: (x, z) => [x, z],
  };
}

/** True when a body's feet at (x, y, z) are under water (for swimming). */
export function wetAt(w: World, x: number, y: number, z: number): boolean {
  const t = w.waterAt(x, z);
  return t !== null && y < t;
}
export { wetPlant };
