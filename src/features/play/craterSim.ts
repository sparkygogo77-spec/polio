import { getPhysicsSettings, splashRadius, type PhysicsSettings } from "./physicsSettings.ts";

export const yields = {
  Grenade: [3, 2], RPG: [5, 3], "Doom Beam": [7, 6], "Orbital Strike": [12, 8],
} as const;
export type Crater = { radius: number; depth: number; rim: boolean; layers: boolean; debris: number };
export type Cell = [number, number, number];

export function craterPlan([cx, cy, cz]: Cell, options: Crater) {
  const cells: Cell[] = [], floor: { at: Cell; kind: string; colour: string }[] = [];
  // A broken centre digs nothing, nor does a broken, zero or negative size. A centre at or below 0 is an ordinary place.
  if (![cx, cy, cz].every(Number.isFinite) || ![options.radius, options.depth].every(v => Number.isFinite(v) && v > 0)) return { cells, floor };
  // Whole blocks only. Under one block wide it is a single column, so never divide by 0.
  const r = Math.floor(Math.min(64, options.radius)), rr = Math.max(1, r * r);
  // `+ 0` turns -0 into 0.
  const at = (x: number, y: number, z: number): Cell => [x + 0, y + 0, z + 0];
  for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
    const d = Math.hypot(x,z);
    if (d > r) continue;
    const n = Math.ceil(options.depth * (1 - d*d/rr));
    for (let i = 0; i < n; i++) cells.push(at(cx+x, cy-i, cz+z));
    const char = options.rim && d > r-1;
    if (char || (n && options.layers)) floor.push({ at: at(cx+x, cy-n, cz+z),
      kind: char ? "scorch" : n > 2 ? "stone" : "dirt",
      colour: char ? "#392620" : n > 2 ? "#807b77" : "#895b38" });
  }
  return {cells, floor};
}

/* ───────────── ⚡ RAY GUN SPLASH (J, 21 Dec 2026) ─────────────
 * "craters that better represent the splash damage represented by the ray gun with just maybe the thinnest glass being
 * cleared or snow or level of whatever it shoots on top of blows away like foliage". The ray gun is not a grenade: it
 * strips the top skin (thin glass, snow, foliage, grass, the top crust) and leaves a shallow scorch on solid ground,
 * never a quarry. Its push is a tight, strong zone at the very centre. */
export const FRAGILE_SURFACES = ["thin_glass", "glass_pane", "snow_layer", "foliage", "grass_tuft", "top_crust"] as const;
export type FragileSurface = typeof FRAGILE_SURFACES[number];
/** Glass only goes near the middle: the thinnest panes, not every window in the street. */
const GLASS: readonly string[] = ["thin_glass", "glass_pane"];
export type SurfaceBlock = { at: Cell; kind: string };
export type RayGunSplash = {
  cleared: SurfaceBlock[];
  scorched: { at: Cell; kind: string; colour: string; depth: number }[];
  kept: SurfaceBlock[];
  /** Tight centre zone (blocks) where mobs are shoved hard; and how hard (game force units). */
  pushRadius: number;
  pushImpulse: number;
  /** Flying bits (snow puffs, leaves, glass shards): one per cleared block, capped. */
  debris: { at: Cell; kind: string }[];
  maxDepth: number;
};

export const isFragile = (kind: string): kind is FragileSurface => (FRAGILE_SURFACES as readonly string[]).includes(kind);

/** `radius` is the gun's own; J's "Ray Gun splash" slider (`s`, the saved one unless given) scales it here, once. */
export function computeRayGunSplash([cx, cy, cz]: Cell, radius: number, surfaceBlocks: readonly SurfaceBlock[],
  s: Readonly<PhysicsSettings> = getPhysicsSettings()): RayGunSplash {
  const scale = Number.isFinite(s.rayGunSplashScale) ? Math.max(0.5, Math.min(2, s.rayGunSplashScale)) : 1;
  const own = Math.max(0.5, Math.min(6, Number.isFinite(radius) ? radius : 2)), r = splashRadius({ ...s, rayGunSplashScale: scale }, own);
  // Holes in the list and blocks with a broken place are left out, so one bad block cannot spoil its column.
  const blocks = surfaceBlocks.filter(b => b?.at && [b.at[0], b.at[1], b.at[2]].every(Number.isFinite));
  // The top block of each column: only it can blow away.
  const top = new Map<string, number>();
  for (const b of blocks) {
    const k = `${b.at[0]},${b.at[2]}`;
    top.set(k, Math.max(top.get(k) ?? -Infinity, b.at[1]));
  }
  const out: RayGunSplash = { cleared: [], scorched: [], kept: [], pushRadius: Math.max(0.75, Math.min(1.6, own * 0.35)) * scale, pushImpulse: 0, debris: [], maxDepth: 0 };
  out.pushImpulse = Math.round(18 * (1 + r * 0.15) * 100) / 100;
  const scorchedCols = new Set<string>();
  for (const b of blocks) {
    const [x, y, z] = b.at, d = Math.hypot(x - cx, (y - cy) * 0.5, z - cz);
    const col = `${x},${z}`, isTop = top.get(col) === y;
    const reach = GLASS.includes(b.kind) ? r * 0.6 : r;
    if (isFragile(b.kind) && isTop && d <= reach && y >= cy - 1) {
      out.cleared.push(b);
      if (out.debris.length < 48) out.debris.push({ at: b.at, kind: b.kind });
      continue;
    }
    out.kept.push(b);
  }
  // Solid ground under (or at) the blast gets a scorch, one block deep at most at the very centre: no quarry.
  const clearedCols = new Set(out.cleared.map(b => `${b.at[0]},${b.at[2]}`));
  const keptTop = new Map<string, number>();
  for (const { at: [x, y, z] } of out.kept) {
    const col = `${x},${z}`;
    keptTop.set(col, Math.max(keptTop.get(col) ?? -Infinity, y));
  }
  for (const b of out.kept) {
    const [x, y, z] = b.at, d = Math.hypot(x - cx, z - cz), col = `${x},${z}`;
    if (isFragile(b.kind) || d > r * 0.75 || scorchedCols.has(col)) continue;
    const exposed = top.get(col) === y || (clearedCols.has(col) && keptTop.get(col) === y);
    if (!exposed || Math.abs(y - cy) > 1.5) continue;
    scorchedCols.add(col);
    const depth = d <= r * 0.25 ? 1 : 0;
    out.maxDepth = Math.max(out.maxDepth, depth);
    out.scorched.push({ at: b.at, kind: "scorch", colour: d <= r * 0.25 ? "#1f3b22" : "#392620", depth });
  }
  return out;
}
