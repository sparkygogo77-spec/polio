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
import { CHUNK, LAND_WATER, SHORE_X, blockAt as genBlockAt, heightAt as genHeightAt, treesOf, type Ground } from "../creatures/terrain.ts";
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
  /** A clear, supported landing for a walker, including any scenery above the ground. */
  canStand?(x: number, z: number): boolean;
}

const fl = Math.floor;

type Spot = [number, number];
function search(x: number, z: number, reach: number, ok: (x: number, z: number) => boolean): Spot | null {
  const cx = fl(x) + 0.5, cz = fl(z) + 0.5;
  if (ok(cx, cz)) return [cx, cz];
  for (let r = 1; r <= reach; r++) for (let n = 0; n < 2 * r; n++) {
    const d = n % 2 ? -(n + 1) / 2 : n / 2;
    if (ok(cx + r, cz + d)) return [cx + r, cz + d];
    if (ok(cx - d, cz + r)) return [cx - d, cz + r];
    if (ok(cx - r, cz - d)) return [cx - r, cz - d];
    if (ok(cx + d, cz - r)) return [cx + d, cz - r];
  }
  return null;
}

// setWorld anchors the first walker at (0,0), with the person and anvil nearby.
// Keep the land start clear, grading the bank down one block per column into a lake.
const START = 6;
export type TreeZone = { minX: number; maxX: number; minZ: number; maxZ: number };

export function inTreeZone(zones: readonly TreeZone[], x: number, z: number, size = 1) {
  return zones.some(b => x < b.maxX && x + size > b.minX && z < b.maxZ && z + size > b.minZ);
}

export function worldTrees(ground: Ground, cx: number, cz: number, seed: number, zones?: readonly TreeZone[]) {
  const trees = treesOf(ground, cx, cz, seed).filter(t => ground !== "land" || Math.hypot(t.x, t.z) > START + 3);
  if (!zones?.length) return trees;
  const inside = ([x, , z]: [number, number, number]) => inTreeZone(zones, x, z);
  return trees.filter(t => !t.logs.some(inside) && !t.leaves.some(inside));
}

/** The endless seeded world (sea or land) as a World. */
export function genWorld(ground: Ground, seed = 5, clearZones?: () => readonly TreeZone[]): World {
  const surface = ground === "sea" ? 0 : LAND_WATER;
  const h = (x: number, z: number) => {
    const i = fl(x), k = fl(z), raw = genHeightAt(ground, i, k, seed);
    if (ground === "sea" || raw > 0) return raw;
    return Math.max(raw, 1 - Math.max(0, fl(Math.hypot(i, k)) - START));
  };
  const waterAt = (x: number, z: number) => h(x, z) < surface ? surface : null;
  // Play indexes logs and leaves as blocks. Check those same cells before placing a body.
  let lastX = NaN, lastZ = NaN, trees: ReturnType<typeof worldTrees> = [];
  let lastZones: readonly TreeZone[] | undefined;
  const canStand = (x: number, z: number) => {
    const top = h(x, z);
    if (top <= surface + 0.5) return false;
    const cx = fl(x / CHUNK), cz = fl(z / CHUNK);
    const zones = clearZones?.();
    if (cx !== lastX || cz !== lastZ || zones !== lastZones) {
      trees = worldTrees(ground, cx, cz, seed, zones);
      lastZones = zones;
      lastX = cx; lastZ = cz;
    }
    const overlaps = ([i, y, k]: [number, number, number]) => i === fl(x) && k === fl(z) && y >= top && y < top + 2;
    return !trees.some(t => t.logs.some(overlaps) || t.leaves.some(overlaps));
  };
  const fillAt = (x: number, y: number, z: number): Fill => {
    const top = h(x, z), yy = fl(y);
    if (yy < top) return "solid";
    return y < surface ? "water" : "air";
  };
  return {
    kind: ground, seed, place: null, bounds: null,
    heightAt: h, waterAt, canStand,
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
    nearestWater: (x, z, deep = 2) => search(x, z, 160, (a, b) => {
      const top = h(a, b);
      return top < surface && surface - top >= deep;
    }),
    nearestDry(x, z) {
      // The sea shore wanders ±20 around SHORE_X. Skip the open ocean on long searches.
      const start = ground === "sea" ? Math.max(x, SHORE_X - 20) : x;
      return search(start, z, 120, canStand) ?? (ground === "land" ? [0.5, 0.5] : [SHORE_X + 20.5, fl(z) + 0.5]);
    },
  };
}

/** A place (real, or a seeded biome place) as a World. */
export function placeWorld(p: Place, seed = 0, drawSupport?: (y: number) => void): World {
  const cell = (x: number, y: number, z: number): [number, number, number] => [fl(x) + p.ox, fl(y) - p.f.y0 + p.f.sea, fl(z) + p.oz];
  const inside = (x: number, z: number, margin = 2) =>
    x >= margin - p.ox && x < p.w - p.ox - margin && z >= margin - p.oz && z < p.d - p.oz - margin;
  const spiral = (x: number, z: number, ok: (x: number, z: number) => boolean): [number, number] | null => {
    const cx = Math.max(-p.ox, Math.min(x, p.w - p.ox - 1));
    const cz = Math.max(-p.oz, Math.min(z, p.d - p.oz - 1));
    return search(cx, cz, Math.max(p.w, p.d), (a, b) => inside(a, b, 0) && ok(a, b));
  };
  // A completely flooded or empty cutout has no shore. Only add a footing if a
  // walker actually needs one, leaving the source file and swimmer spawns alone.
  let support: number | undefined;
  const supported = (x: number, z: number) => support !== undefined && fl(x) === 0 && fl(z) === 0;
  const footing = (x: number, y: number, z: number) => supported(x, z) && fl(y) === support;
  const canStand = (x: number, z: number) => {
    if (!inside(x, z, 0) || w.waterAt(x, z) !== null) return false;
    const y = w.heightAt(x, z);
    const open = (at: number) => {
      const kind = w.fillAt(x, at, z);
      return kind === "air" || kind === "plant";
    };
    return w.solid(x, y - 1, z) && open(y) && open(y + 1);
  };
  const w: World = {
    kind: "place", seed, place: p.f.id,
    bounds: { minX: -p.ox, maxX: p.w - p.ox, minZ: -p.oz, maxZ: p.d - p.oz, minY: p.yOf(0), maxY: p.yOf(p.h) },
    heightAt: (x, z) => supported(x, z) ? support! + 1 : p.groundAt(x, z),
    waterAt: (x, z) => supported(x, z) ? null : p.waterAt(x, z),
    fillAt: (x, y, z) => footing(x, y, z) ? "solid" : p.kind(...cell(x, y, z)),
    blockAt: (x, y, z) => footing(x, y, z) ? "minecraft:stone" : p.name(...cell(x, y, z)),
    solid: (x, y, z) => w.fillAt(x, y, z) === "solid",
    inside, canStand,
    nearestWater: (x, z, deep = 2) => spiral(x, z, (a, b) => { const t = w.waterAt(a, b); return inside(a, b, 1) && t !== null && t - w.heightAt(a, b) >= deep; }),
    nearestDry(x, z) {
      const spot = spiral(x, z, (a, b) => inside(a, b, 3) && canStand(a, b)) ?? spiral(x, z, canStand);
      if (spot) return spot;
      support = Math.max(0, p.topAt(0, 0));
      if (w.bounds) w.bounds.maxY = Math.max(w.bounds.maxY, support + 1);
      drawSupport?.(support);
      return [0.5, 0.5];
    },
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
export function nearestRoom(w: Pick<World, "heightAt" | "waterAt" | "canStand">, x: number, z: number, r: number, o: { land?: Land | null; wet?: boolean; deep?: number; reach?: number } = {}): [number, number] | null {
  const deep = o.deep ?? 2, reach = o.reach ?? Math.max(48, r * 4), step = Math.max(1, Math.min(Math.max(1, r / 3), reach / 16));
  const okWater = (a: number, b: number) => {
    if (!o.wet && w.canStand) return w.canStand(a, b);
    const t = w.waterAt(a, b);
    return o.wet ? t !== null && t - w.heightAt(a, b) >= deep : t === null;
  };
  let best: [number, number] | null = null, bestRough = Infinity;
  const want = roomRough(r);
  for (let ring = 0; ring * step <= reach; ring++) {
    for (let a = -ring; a <= ring; a++) for (const [dx, dz] of ring ? ([[a, -ring], [a, ring], [-ring, a], [ring, a]] as const) : ([[0, 0]] as const)) {
      const center = !o.wet && w.canStand;
      const px = center ? fl(x + dx * step) + 0.5 : x + dx * step, pz = center ? fl(z + dz * step) + 0.5 : z + dz * step;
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

export { wetPlant };
