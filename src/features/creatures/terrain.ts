/**
 * 🌊 SIMVIEW part 2 (J, 1 Dec ~22:50: "they were walking off the generated area, which is bad; I should have an entire
 * optimally generated sea"): an endless block world made round the creature in chunks as it goes, import-free (the
 * viewer draws it; node tests run it). The same height everywhere for the same seed, so a chunk is built once, dropped
 * when far and built the same again when it comes back.
 *
 * Sea: seabed of sand, gravel and clay round 21 blocks under the surface (y 0), rolling dunes and trenches, seagrass and
 * kelp (kelp up to 14 blocks tall). Land: grass over dirt round y 0, gentle hills, tall grass and the odd bush.
 */

export type Ground = "sea" | "land";
export const CHUNK = 32;
/** Chunks drawn round the camera's chunk each way (5 × 5 = 25 chunks, about 160 blocks across). */
export const RADIUS = 2;
export const SEA_FLOOR = -21;

function hash(x: number, z: number, seed: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const fade = (t: number) => t * t * (3 - 2 * t);
/** Smooth value noise, 0..1. */
function noise(x: number, z: number, seed: number): number {
  const xi = Math.floor(x), zi = Math.floor(z), xf = fade(x - xi), zf = fade(z - zi);
  const a = hash(xi, zi, seed), b = hash(xi + 1, zi, seed), c = hash(xi, zi + 1, seed), d = hash(xi + 1, zi + 1, seed);
  return a + (b - a) * xf + (c - a) * zf + (a - b - c + d) * xf * zf;
}

// Fixed space for the working set of the generated world. Tag each slot with
// its full coordinates and seed. A collision only evicts a sample. Placed and
// broken blocks live above this immutable layer and never enter this cache.
class HeightGrid {
  readonly x = new Int32Array(65536);
  readonly z = new Int32Array(65536);
  readonly seed = new Int32Array(65536);
  readonly value = new Float32Array(65536).fill(NaN);
}
const grids: Partial<Record<Ground, HeightGrid>> = {};

/** Sampled by the chunk builder, water, sight, feet and navigation. */
export function heightAt(ground: Ground, x: number, z: number, seed = 5): number {
  if ((x | 0) !== x || (z | 0) !== z || (seed | 0) !== seed) return terrainHeight(ground, x, z, seed);
  const table = grids[ground] ??= new HeightGrid();
  const i = ((z & 255) << 8) | (x & 255);
  if (table.x[i] === x && table.z[i] === z && table.seed[i] === seed && !Number.isNaN(table.value[i])) return table.value[i]!;
  table.x[i] = x;
  table.z[i] = z;
  table.seed[i] = seed;
  return table.value[i] = terrainHeight(ground, x, z, seed);
}

/** Uncached terrain function, also used for continuous coordinates. */
export function terrainHeight(ground: Ground, x: number, z: number, seed = 5): number {
  const big = noise(x / 64, z / 64, seed), mid = noise(x / 22, z / 22, seed + 1), small = noise(x / 7, z / 7, seed + 2);
  if (ground === "sea") {
    const trench = Math.max(0, 0.32 - Math.abs(noise(x / 90, z / 90, seed + 3) - 0.5)) * 14;
    const bed = SEA_FLOOR + (big - 0.5) * 10 + (mid - 0.5) * 4 + (small - 0.5) * 1.2 - trench * trench * 0.35;
    /* 🌳 BIOMES (J, 2 Dec: "generate a beach on the edge of the water for me"): the sea meets land east of the middle:
       the bed rises to shallows, a sand beach with dunes, then grass. */
    const s = shoreAt(x, z, seed);
    if (s < -64) return Math.round(bed);
    if (s < -10) return Math.round(bed + (-2 - bed) * ease((s + 64) / 54));
    if (s < 0) return Math.round(-2 + (s + 10) * 0.12 + (small - 0.5) * 0.6);
    const dune = s > 6 ? Math.max(0, noise(x / 9, z / 9, seed + 31) - 0.45) * 7 * Math.min(1, (s - 6) / 6) : 0;
    if (s < 22) return Math.round(1 + s * 0.06 + dune);
    return Math.round(2 + Math.min(3, (s - 22) * 0.12) + (mid - 0.5) * 3 + (small - 0.5) + Math.max(0, dune * (1 - (s - 22) / 10)));
  }
  /* 🌫 SANDREAL2 (J, 10 Dec: "this geography doesnt feel accurately generated enough … make it 1 to 1"): the game's
     plains roll a few blocks up and down everywhere; the land was cut flat at 0 (half of it dead level). Now it rolls
     round y 3; water lies only in its lakes. */
  const h = Math.round(3 + (big - 0.5) * 8 + (mid - 0.5) * 3 + (small - 0.5) * 1.2);
  const g = lakeRaw(x, z, seed);
  /* A lake's bed is a bowl with a ragged floor (not rings of steps), and the land round it slopes down to its water
     over a few blocks (it stood up to 6 blocks over the water in one sheer step). */
  if (g > 0) return Math.min(h, -1 - Math.max(0, Math.round(ease(g) * 5 + (small - 0.5) * 1.6 + (mid - 0.5) * 1.2)));
  if (g > -0.6 && h > 0) return Math.min(h, Math.round(-g * 12));
  /* away from the lakes the land keeps above their water (a hollow is dry ground, not a puddle) */
  return Math.max(0, h);
}

/**
 * 🌊 SIMVIEW3 (J, 2 Dec: "when swimming it needs to be placed in water, we need this 1 to 1"): the land world has real
 * lakes (dug up to 7 blocks under its water) so a swimmer added to a land sandbox lives in water. One lake always sits
 * just beside the middle; more come and go with the noise. 0 = dry, up to 1 = the deepest middle of a lake.
 */
export const LAKE_AT: readonly [number, number] = [0, 50];
export const LAND_WATER = -0.4;
export function lakeAt(x: number, z: number, seed = 5): number { return Math.max(0, Math.min(1, lakeRaw(x, z, seed))); }
/** Under 0: how far out of a lake (its shore slope is the band down to -0.35). */
function lakeRaw(x: number, z: number, seed: number): number {
  const near = 1.25 - Math.hypot(x - LAKE_AT[0], z - LAKE_AT[1]) / 28 + (noise(x / 9, z / 9, seed + 23) - 0.5) * 0.5;
  const far = (noise(x / 46, z / 46, seed + 21) - 0.66) / 0.3 + (noise(x / 9, z / 9, seed + 23) - 0.5) * 0.3;
  return Math.max(near, far);
}
/** How far a spot is inland of the sea world's shore (blocks; < 0 = out to sea). The shore wanders round x 60. */
export const SHORE_X = 60;
export function shoreAt(x: number, z: number, seed = 5): number { return x - SHORE_X - (noise(z / 70, 3.7, seed + 29) - 0.5) * 40; }
const ease = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/** The water's top over a column (y), or null where it is dry. The sea is water up to its shore (surface y 0). */
export function waterAt(ground: Ground, x: number, z: number, seed = 5): number | null {
  if (ground === "sea") return heightAt(ground, Math.floor(x), Math.floor(z), seed) <= -1 ? 0 : null;
  return heightAt(ground, Math.floor(x), Math.floor(z), seed) <= -1 ? LAND_WATER : null;
}
/** The nearest spot (column middle) with at least `deep` blocks of water, searched outward in rings; null when none within `reach`. */
export function nearestWater(ground: Ground, x: number, z: number, deep = 2, reach = 160, seed = 5): [number, number] | null {
  const ok = (a: number, b: number) => { const w = waterAt(ground, a, b, seed); return w !== null && w - heightAt(ground, Math.floor(a), Math.floor(b), seed) >= deep; };
  if (ok(x, z)) return [x, z];
  for (let r = 2; r <= reach; r += 2) {
    const n = Math.max(8, Math.round(r * 1.5));
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (ok(px, pz)) return [Math.floor(px) + 0.5, Math.floor(pz) + 0.5]; }
  }
  return null;
}

export type Block = "sand" | "gravel" | "clay" | "grass" | "dirt" | "stone";
/** The top block of a column. */
export function blockAt(ground: Ground, x: number, z: number, seed = 5): Block {
  const n = noise(x / 12, z / 12, seed + 7);
  if (ground === "sea") { const s = shoreAt(x, z, seed); return s > 22 + n * 6 ? "grass" : s > -40 ? "sand" : n < 0.62 ? "sand" : n < 0.82 ? "gravel" : "clay"; }
  if (lakeAt(x, z, seed) > 0) return n < 0.7 ? "sand" : "clay";
  const y = heightAt(ground, x, z, seed);
  /* the game's lake and pond edges: sand and a little gravel where the land meets the water */
  if (y <= 0 && lakeRaw(x, z, seed) > -0.12) return n < 0.8 ? "sand" : "gravel";
  return y > 8 && n > 0.7 ? "stone" : "grass";
}
export const COLOURS: Record<Block, string> = { sand: "#d9cc93", gravel: "#857f7b", clay: "#9aa3b2", grass: "#5f9b3c", dirt: "#7a5636", stone: "#7d7d7d" };

export type Plant = { x: number; z: number; y: number; tall: number; kind: "kelp" | "seagrass" | "grass" | "bush" | "tallgrass" | "poppy" | "dandelion" | "cornflower" | "oxeye" };
/** The plants of one chunk (deterministic). */
export function plantsOf(ground: Ground, cx: number, cz: number, seed = 5): Plant[] {
  const out: Plant[] = [];
  for (let i = 0; i < CHUNK; i++) for (let k = 0; k < CHUNK; k++) {
    const x = cx * CHUNK + i, z = cz * CHUNK + k, r = hash(x, z, seed + 11), y = heightAt(ground, x, z, seed);
    if (ground === "sea" && y >= 0) {
      /* the beach: grass tufts on the dunes, grass and the odd bush inland */
      const s = shoreAt(x, z, seed);
      if (s > 22) { if (r < 0.12) out.push({ x, z, y, tall: 1, kind: "grass" }); else if (r > 0.994) out.push({ x, z, y, tall: 2, kind: "bush" }); }
      else if (s > 6 && r < 0.07) out.push({ x, z, y, tall: 1, kind: "grass" });
    } else if (ground === "sea") {
      const patch = noise(x / 18, z / 18, seed + 13);
      if (patch > 0.6 && r < 0.09 && y < -8) out.push({ x, z, y, tall: 4 + Math.floor(hash(x, z, seed + 17) * Math.min(10, -y - 6)), kind: "kelp" });
      else if (r < 0.06 + patch * 0.08) out.push({ x, z, y, tall: 1, kind: "seagrass" });
    } else if (y <= -1) {
      if (r < 0.08) out.push({ x, z, y, tall: 1, kind: "seagrass" });
    } else {
      /* 🖼 SHOWCASE (J, 22:55: "more realistic looking landscape like in the game"): plains cover as the game has it:
         short and tall grass, flowers in patches (poppy, dandelion, cornflower, oxeye), the odd bush */
      if (blockAt(ground, x, z, seed) !== "grass") continue;
      const meadow = noise(x / 14, z / 14, seed + 41);
      if (r < 0.2) out.push({ x, z, y, tall: 1, kind: "grass" });
      else if (r < 0.26) out.push({ x, z, y, tall: 2, kind: "tallgrass" });
      else if (r < 0.26 + Math.max(0, meadow - 0.55) * 0.3) { const f = hash(x, z, seed + 43); out.push({ x, z, y, tall: 1, kind: f < 0.35 ? "dandelion" : f < 0.65 ? "poppy" : f < 0.85 ? "oxeye" : "cornflower" }); }
      else if (r > 0.997) out.push({ x, z, y, tall: 2, kind: "bush" });
    }
  }
  return out;
}

/**
 * 🖼 SHOWCASE: the trees of one chunk, as the game grows them on grass: oaks (4-6 log trunk, two wide leaf layers of
 * 5 × 5 with ragged corners, two narrow ones on top) and, in places, birches (white trunk, 5-7 tall). Woods come in
 * patches; out of them a lone tree here and there. Not in the trunk's own column of plants. Each cell is [x, y, z].
 */
export type Tree = { x: number; z: number; y: number; kind: "oak" | "birch"; logs: [number, number, number][]; leaves: [number, number, number][] };
export function treesOf(ground: Ground, cx: number, cz: number, seed = 5): Tree[] {
  const out: Tree[] = [];
  for (let i = 2; i < CHUNK - 2; i++) for (let k = 2; k < CHUNK - 2; k++) {
    const x = cx * CHUNK + i, z = cz * CHUNK + k;
    const wood = noise(x / 40, z / 40, seed + 51);
    /* 🌫 SANDREAL2: the game's plains grow a lone tree in about one chunk of 16 × 16 in twenty (0.05 a chunk, 0.0002 a
       column); lone trees were 0.0025 a column, about 13 times that. Woods (forest: ~10 a chunk) stay in patches. */
    const p = wood > 0.62 ? 0.03 : 0.0002;
    if (hash(x, z, seed + 53) >= p) continue;
    if (blockAt(ground, x, z, seed) !== "grass") continue;
    const y = heightAt(ground, x, z, seed);
    if (y < 0 || waterAt(ground, x, z, seed) !== null) continue;
    if (ground === "sea" && shoreAt(x, z, seed) < 30) continue;
    /* no two trunks closer than 3 blocks: the lower-hash one wins */
    let crowded = false;
    for (let a = -3; a <= 3 && !crowded; a++) for (let b = -3; b <= 3; b++) if ((a || b) && hash(x + a, z + b, seed + 53) < Math.min(p, hash(x, z, seed + 53))) { crowded = true; break; }
    if (crowded) continue;
    const birch = noise(x / 60, z / 60, seed + 57) > 0.68;
    const h = (birch ? 5 : 4) + Math.floor(hash(x, z, seed + 59) * 3);
    const logs: [number, number, number][] = [];
    for (let t = 0; t < h; t++) logs.push([x, y + t, z]);
    const leaves: [number, number, number][] = [];
    const top = y + h;
    for (let ly = top - 3; ly <= top; ly++) {
      const r = ly >= top - 1 ? 1 : 2;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
        if (a === 0 && b === 0 && ly < top) continue; /* the trunk */
        const corner = Math.abs(a) === r && Math.abs(b) === r;
        if (corner && (ly === top || hash(x + a * 7, z + b * 11 + ly, seed + 61) < 0.5)) continue;
        leaves.push([x + a, ly, z + b]);
      }
    }
    out.push({ x, z, y, kind: birch ? "birch" : "oak", logs, leaves });
  }
  return out;
}

/** One column's blocks to draw: from the top down to the lowest neighbour (so no gaps show at steps). */
export function columnDepth(ground: Ground, x: number, z: number, seed = 5): number {
  const h = heightAt(ground, x, z, seed);
  const low = Math.min(heightAt(ground, x + 1, z, seed), heightAt(ground, x - 1, z, seed), heightAt(ground, x, z + 1, seed), heightAt(ground, x, z - 1, seed));
  return Math.max(1, h - low + 1);
}

/** The chunks to draw round a spot: a square of RADIUS each way. */
export function chunksAround(x: number, z: number, radius = RADIUS): [number, number][] {
  const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), out: [number, number][] = [];
  for (let i = -radius; i <= radius; i++) for (let k = -radius; k <= radius; k++) out.push([cx + i, cz + k]);
  return out;
}

/** 🌊 SIMVIEW3: the nearest dry column to a spot (a walker is never set down in a lake); itself when dry. */
export function nearestDry(ground: Ground, x: number, z: number, reach = 120, seed = 5): [number, number] {
  if (waterAt(ground, x, z, seed) === null) return [x, z];
  for (let r = 2; r <= reach; r += 2) {
    const n = Math.max(8, Math.round(r * 1.5));
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (waterAt(ground, px, pz, seed) === null) return [Math.floor(px) + 0.5, Math.floor(pz) + 0.5]; }
  }
  return [x, z];
}
