// Penetration units spent per full block of travel.
const log = 2;
export const BLOCK_DENSITY = Object.freeze({
  air: 0, leaves: 0.0625, glass: 0.125, wool: 0.1875, drywall: 0.25,
  planks: log / 4, dirt: 0.625, sand: 0.75, plaster: 1, brick: 1.5,
  log, stone: 3, ore: 4, iron: 8, steel: 8, iron_block: 8,
  obsidian: 12, bedrock: 16,
});
export type Material = keyof typeof BLOCK_DENSITY;

/** The ground's other names. */
const GROUND = new Set(["grass", "grass_block", "podzol", "mycelium", "farmland", "dirt_path", "coarse_dirt", "rooted_dirt", "mud", "clay", "gravel", "snow_block"]);

function materialOf(name: string): Material {
  const id = name.trim().toLowerCase().replace(/^minecraft:/, "");
  if (Object.hasOwn(BLOCK_DENSITY, id)) return id as Material;
  if (id === "reinforced_steel") return "steel";
  if (GROUND.has(id)) return "dirt";
  if (id === "snow") return "wool";
  if (/_(wood|stem|hyphae)$/.test(id)) return "log";
  for (const type of ["planks", "log", "leaves", "wool", "glass", "ore"] as const) {
    if (id.endsWith("_" + type)) return type;
  }
  return "stone";
}

/** Travel in blocks. Spending the last unit stops at the far face. */
export function resolvePenetration(name: string, power: number, thickness = 1) {
  if (!Number.isFinite(power) || power < 0 || !Number.isFinite(thickness) || thickness <= 0) {
    throw new RangeError("Expected finite nonnegative power and positive thickness");
  }
  const material = materialOf(name);
  const density = BLOCK_DENSITY[material];
  const embedBullet = material === "iron" || material === "steel" || material === "iron_block";
  const solidStop = embedBullet || material === "obsidian" || material === "bedrock";
  const maxPenetration = solidStop ? 0 : density ? power / density : Infinity;
  const remainingPower = solidStop ? 0 : Math.max(0, power - density * thickness);
  return { material, density, maxPenetration, remainingPower, embedBullet,
    stopsBullet: density > 0 && remainingPower === 0 };
}

export type RayLayer = string | { material: string; thickness?: number };

/** Adjacent segments share a budget. Air does not restore spent bullet energy; it only resets contiguous wall tracking. */
export function resolveRay(layers: readonly RayLayer[], power: number) {
  let remainingPower = power;
  const hits = [];
  for (const layer of layers) {
    const { material, thickness = 1 } = typeof layer === "string" ? { material: layer } : layer;
    const hit = resolvePenetration(material, remainingPower, thickness);
    hits.push(hit);
    remainingPower = hit.remainingPower;
    if (hit.stopsBullet) {
      return { hits, remainingPower, stopsBullet: true, embedBullet: hit.embedBullet, stoppedAt: hits.length - 1 };
    }
  }
  return { hits, remainingPower, stopsBullet: false, embedBullet: false, stoppedAt: -1 };
}
