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

/** The top block's height (whole blocks; the block's top face is at this y) at a column. */
export function heightAt(ground: Ground, x: number, z: number, seed = 5): number {
  const big = noise(x / 64, z / 64, seed), mid = noise(x / 22, z / 22, seed + 1), small = noise(x / 7, z / 7, seed + 2);
  if (ground === "sea") {
    const trench = Math.max(0, 0.32 - Math.abs(noise(x / 90, z / 90, seed + 3) - 0.5)) * 14;
    return Math.round(SEA_FLOOR + (big - 0.5) * 10 + (mid - 0.5) * 4 + (small - 0.5) * 1.2 - trench * trench * 0.35);
  }
  return Math.round((big - 0.5) * 9 + (mid - 0.5) * 3 + (small - 0.5));
}

export type Block = "sand" | "gravel" | "clay" | "grass" | "dirt" | "stone";
/** The top block of a column. */
export function blockAt(ground: Ground, x: number, z: number, seed = 5): Block {
  const n = noise(x / 12, z / 12, seed + 7);
  if (ground === "sea") return n < 0.62 ? "sand" : n < 0.82 ? "gravel" : "clay";
  return heightAt(ground, x, z, seed) > 3 && n > 0.7 ? "stone" : "grass";
}
export const COLOURS: Record<Block, string> = { sand: "#d9cc93", gravel: "#857f7b", clay: "#9aa3b2", grass: "#5f9b3c", dirt: "#7a5636", stone: "#7d7d7d" };

export type Plant = { x: number; z: number; y: number; tall: number; kind: "kelp" | "seagrass" | "grass" | "bush" };
/** The plants of one chunk (deterministic). */
export function plantsOf(ground: Ground, cx: number, cz: number, seed = 5): Plant[] {
  const out: Plant[] = [];
  for (let i = 0; i < CHUNK; i++) for (let k = 0; k < CHUNK; k++) {
    const x = cx * CHUNK + i, z = cz * CHUNK + k, r = hash(x, z, seed + 11), y = heightAt(ground, x, z, seed);
    if (ground === "sea") {
      const patch = noise(x / 18, z / 18, seed + 13);
      if (patch > 0.6 && r < 0.09) out.push({ x, z, y, tall: 4 + Math.floor(hash(x, z, seed + 17) * Math.min(10, -y - 6)), kind: "kelp" });
      else if (r < 0.06 + patch * 0.08) out.push({ x, z, y, tall: 1, kind: "seagrass" });
    } else {
      if (r < 0.12) out.push({ x, z, y, tall: 1, kind: "grass" });
      else if (r > 0.996) out.push({ x, z, y, tall: 2, kind: "bush" });
    }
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
