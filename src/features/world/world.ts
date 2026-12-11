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

/**
 * 🪂 SANDGROUND (🧫 SIMTEST, 10 Dec: the T-rex walked to x 115 in a world whose edge was 80; Godzilla to −103): the square
 * of land the creatures live on (sandbox x and z), the drawn chunks of the endless world or a place's own edges.
 */
export type Land = { x0: number; z0: number; x1: number; z1: number };
/** A place's land (null for the endless world: its land is what is drawn round the camera, asked of its drawer). */
export function landOf(w: World): Land | null {
  return w.bounds ? { x0: w.bounds.minX, z0: w.bounds.minZ, x1: w.bounds.maxX, z1: w.bounds.maxZ } : null;
}
/** The spot pulled back onto the land with a body of radius `r` kept off its edge (on a land narrower than the body: its middle). */
export function keepOnLand(land: Land, x: number, z: number, r: number): [number, number] {
  const mx = Math.min(Math.max(0, r), (land.x1 - land.x0) / 2), mz = Math.min(Math.max(0, r), (land.z1 - land.z0) / 2);
  return [Math.max(land.x0 + mx, Math.min(land.x1 - mx, x)), Math.max(land.z0 + mz, Math.min(land.z1 - mz, z))];
}
/** True when a body of radius `r` at the spot is wholly on the land. */
export function onLand(land: Land | null, x: number, z: number, r: number): boolean {
  if (!land) return true;
  const [a, b] = keepOnLand(land, x, z, r);
  return Math.abs(a - x) < 1e-6 && Math.abs(b - z) < 1e-6;
}
/** How uneven the ground is under a body of radius `r` (highest less lowest over a 5 × 5 grid across it). */
export function roughness(height: (x: number, z: number) => number, x: number, z: number, r: number): number {
  let lo = Infinity, hi = -Infinity;
  const s = Math.max(0.5, r);
  for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) { const h = height(x + (i * s) / 2, z + (k * s) / 2); if (h < lo) lo = h; if (h > hi) hi = h; }
  return hi - lo;
}
/** The roughness a body of radius `r` stands on (its legs take up the rest): 1.5 blocks, more for a bigger body. */
export const roomRough = (r: number) => Math.max(1.5, r * 0.2);
/**
 * 🪂 SANDGROUND (🧫 SIMTEST: the T-rex set down in Big cave stood 19 blocks over the ground, its tail on a ledge and its
 * feet over a pit): the nearest spot where a body of radius `r` has room: dry (or, `wet`, at least `deep` of water), all of
 * it on the land, the ground under it no rougher than it can stand on. The smoothest spot seen when none is smooth enough;
 * null when no spot is dry (or wet) enough at all.
 */
export function nearestRoom(w: Pick<World, "heightAt" | "waterAt">, x: number, z: number, r: number, o: { land?: Land | null; wet?: boolean; deep?: number; reach?: number } = {}): [number, number] | null {
  const deep = o.deep ?? 2, reach = o.reach ?? Math.max(48, r * 4), step = Math.max(1, Math.min(Math.max(1, r / 3), reach / 16));
  const okWater = (a: number, b: number) => { const t = w.waterAt(a, b); return o.wet ? t !== null && t - w.heightAt(a, b) >= deep : t === null; };
  let best: [number, number] | null = null, bestRough = Infinity;
  const want = roomRough(r);
  for (let ring = 0; ring * step <= reach; ring++) {
    for (let a = -ring; a <= ring; a++) for (const [dx, dz] of ring ? ([[a, -ring], [a, ring], [-ring, a], [ring, a]] as const) : ([[0, 0]] as const)) {
      const px = x + dx * step, pz = z + dz * step;
      if (o.land && !onLand(o.land, px, pz, r)) continue;
      if (!okWater(px, pz)) continue;
      const rough = o.wet ? 0 : roughness(w.heightAt, px, pz, r);
      if (rough <= want) return [px, pz];
      if (rough < bestRough) { bestRough = rough; best = [px, pz]; }
    }
  }
  return best;
}

/**
 * 🪂 SANDGROUND (🧫 SIMTEST: "Godzilla is half the size of the world", radius 41 in a 160-block world): how many 32-block
 * chunks out the endless world is drawn so it is at least `ROOM` of its biggest creature's radii across (1 to 12).
 */
export const ROOM = 6;
export function roomFor(radius: number): number { return Math.max(1, Math.min(12, Math.ceil(((ROOM * radius) / 32 - 1) / 2))); }

/** True when a body's feet at (x, y, z) are under water (for swimming). */
export function wetAt(w: World, x: number, y: number, z: number): boolean {
  const t = w.waterAt(x, z);
  return t !== null && y < t;
}
export { wetPlant };
