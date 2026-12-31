/**
 * 🌊 DEEPSEA2 (J, 9 Dec: "find some deep dark see mods and import to simulator to present what itd look like for a
 * proper generated sea so we can have our giant mobs"): a deep dark sea as a seeded place the sandbox's "Load place"
 * opens. One sea floor in four takes, each from the deep-sea mods that do it best (🌊 DEEPSEA's report,
 * handovers/open/deepsea.md): a shallow shelf at one side with kelp, a slope, an abyssal plain about 80 blocks down and a
 * trench across it down to about 110 (Deeper Oceans' 3x depth, Alex's Caves' Abyssal Chasm). Room for the giant mobs.
 *
 *   A · Abyssal trench     Alex's Caves (chasm, muck floor, vents, tube worms) + vanilla Deep Dark (sculk)
 *   B · Magma floor        J's kraken 04 "sits on the floor with the magma"; FDSE's Benthic Behemoth floor: basalt,
 *                           magma cracks, lava pools in the trench, black smoker chimneys
 *   C · Glowing garden     Ocean Overhaul (glowing plankton, living abyssal coral): glowing coral trees, sea pickle
 *                           fields; for the bioluminescent mosasaurus
 *   D · Ship & whale graveyard   Aquamirae (ship graveyard): wrecks on the floor round a giant whale-fall ribcage
 *
 * Glowing blocks (magma, lava, sea lanterns, froglights, shroomlight, sea pickles, glow lichen) are drawn unlit by the
 * sandbox (placeWorld.ts), and the water darkens to near black with depth (stage/places.ts, after Depth Fog), so the
 * only light far down is what glows. Vanilla block names only, so the same floor can be built in the mod.
 * Its output is a `PlaceFile` like `generatePlace`'s. Import-free (node tests).
 */
import type { AtlasSpot } from "./place";
import { Grid, SEA, fbm, hash, seedOf, type GenPlace } from "./biomegen.ts";

export type DeepTake = "a" | "b" | "c" | "d";
type Take = { name: string; note: string; mods: string; plain: number; trench: number; mobs: string[] };

/** The four takes: the floor's depth (a Minecraft y), the trench's extra depth, who lives there, which mods it shows. */
export const TAKES: Record<DeepTake, Take> = {
  a: { name: "A · Abyssal trench", plain: -18, trench: 34, mobs: ["kraken", "shark"], mods: "Alex's Caves (Abyssal Chasm), Deeper Oceans, vanilla Deep Dark",
    note: "a trench about 110 down, muck floor, sculk, hot vents ringed by tube worms, glow lichen on the walls" },
  b: { name: "B · Magma floor (kraken lair)", plain: -14, trench: 22, mobs: ["kraken"], mods: "FDSE (Benthic Behemoth), Alex's Caves (geothermal vents)",
    note: "basalt floor cracked with magma, lava pools in the trench, black smoker chimneys: where the magma kraken sits" },
  c: { name: "C · Glowing garden", plain: -8, trench: 14, mobs: ["mosasaurus", "shark"], mods: "Ocean Overhaul (plankton blooms, living abyssal coral), FDSE (glowing creatures)",
    note: "glowing coral trees and sea pickle fields in the dark: the bioluminescent mosasaurus's sea" },
  d: { name: "D · Ship & whale graveyard", plain: -12, trench: 18, mobs: ["crab", "shark", "kraken"], mods: "Aquamirae (Ship Graveyard), Alex's Caves (whale fall)",
    note: "sunken hulls lit by old lanterns round a giant whale-fall ribcage" },
};
export const DEEP_TAKES = Object.keys(TAKES) as DeepTake[];

/** The takes as "Load place" spots (group `deepsea`; their x, z are not on the seed's map). */
export const DEEPSEA_SPOTS: AtlasSpot[] = DEEP_TAKES.map((t) => ({ id: `deepsea-${t}`, name: `${TAKES[t].name} (deep sea)`, biome: "deepsea", group: "deepsea", x: 0, z: 0, note: `${TAKES[t].note} · from ${TAKES[t].mods}`, mobs: TAKES[t].mobs }));
export const takeOf = (id: string): DeepTake | null => { const m = /^deepsea-([abcd])$/.exec(id); return m ? (m[1] as DeepTake) : null; };

/** Blocks the sandbox draws unlit (they glow in the dark). */
export const GLOW = /^(minecraft:)?(magma_block|lava|sea_lantern|shroomlight|\w+_froglight|glowstone|sea_pickle|glow_lichen|crying_obsidian|sculk_catalyst)$/;

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The sea floor's top block (Minecraft y) at window cell (i, k) of a `W` x `D` window. */
export function deepFloor(seed: number, take: DeepTake, i: number, k: number, W: number, D: number): { g: number; trench: number; shelf: number } {
  const T = TAKES[take];
  const u = k / D + 0.06 * fbm(seed + 5, i, k, 50);
  /* shelf (8–16 deep) → slope → abyssal plain */
  const shelf = 1 - smooth(0.12, 0.36, u);
  let g = SEA - 8 - u * 40 + (T.plain - (SEA - 8 - u * 40)) * (1 - shelf);
  /* the trench: a winding cut across the plain, steep walls, a rough bottom */
  const zc = D * 0.7 + fbm(seed + 7, i, 0, 60) * D * 0.14, dd = Math.abs(k - zc), half = 9 + fbm(seed + 8, i, 0, 40) * 4;
  const trench = smooth(half + 7, half * 0.45, dd) * (1 - shelf);
  g -= trench * (T.trench + fbm(seed + 9, i, k, 14) * 5);
  /* rolling plain, rocky outcrops */
  g += fbm(seed + 10, i, k, 22) * (1.5 + 2 * (1 - shelf)) + Math.max(0, fbm(seed + 11, i, k, 16) - 0.45) * 14 * (1 - shelf) * (1 - trench);
  return { g: Math.round(g), trench, shelf };
}

/**
 * One take of the deep dark sea, `size` blocks across (J's size pick in the sandbox). Same seed and take → the same
 * blocks. `mobs` are where the take's creatures start (swimmers over deep water).
 */
export function generateDeepSea(seedIn: string | number, take: DeepTake, size = 128, opt: { id?: string; name?: string } = {}): GenPlace & { take: DeepTake; deepest: number } {
  const seed = seedOf(seedIn) ^ (take.charCodeAt(0) * 7919), T = TAKES[take];
  const W = size, D = size;
  const gh = new Int16Array(W * D), tr = new Float32Array(W * D), sh = new Float32Array(W * D);
  let lo = Infinity;
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) { const f = deepFloor(seed, take, i, k, W, D); gh[k * W + i] = f.g; tr[k * W + i] = f.trench; sh[k * W + i] = f.shelf; lo = Math.min(lo, f.g); }
  const y0 = lo - 8, G = new Grid(W, D, SEA + 8 - y0 + 1, y0);
  const at = (i: number, k: number) => gh[Math.max(0, Math.min(D - 1, k)) * W + Math.max(0, Math.min(W - 1, i))]!;
  const features: string[] = [];
  /* ground and water */
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) {
    const g = gh[k * W + i]!, depth = SEA - g, t = tr[k * W + i]!, q = hash(seed, i, k, 1);
    const steep = Math.max(Math.abs(at(i + 1, k) - at(i - 1, k)), Math.abs(at(i, k + 1) - at(i, k - 1))) > 4;
    let top: string, sub: string;
    if (depth < 18) { top = q < 0.15 ? "gravel" : "sand"; sub = "sand"; }
    else if (depth < 45 || steep) { top = steep ? (q < 0.5 ? "deepslate" : "tuff") : q < 0.5 ? "gravel" : "stone"; sub = "stone"; }
    else if (take === "b") { top = t > 0.3 ? "blackstone" : q < 0.6 ? "basalt" : "smooth_basalt"; sub = "blackstone"; }
    else if (take === "c") { top = q < 0.25 ? "clay" : "mud"; sub = "mud"; }
    else { top = q < 0.18 ? "clay" : q < 0.3 ? "gravel" : "mud"; sub = "packed_mud"; }
    /* A: the Deep Dark's sculk spreads over the muck in patches */
    if (take === "a" && depth >= 45 && !steep && fbm(seed + 20, i, k, 12) > 0.32) top = hash(seed, i, k, 2) < 0.03 ? "sculk_catalyst" : "sculk";
    /* B: magma cracks across the plain (thin ridges of noise), lava pools along the trench's bottom */
    if (take === "b" && depth >= 40 && Math.abs(fbm(seed + 21, i, k, 26)) < 0.045) top = "magma_block";
    for (let y = y0; y <= g; y++) G.set(i, y, k, y === g ? top : g - y < 4 ? sub : y < 0 ? "deepslate" : "stone");
    if (take === "b" && t > 0.85 && fbm(seed + 22, i, k, 10) > 0.1) { G.set(i, g, k, "lava"); G.set(i, g - 1, k, "magma_block"); }
    for (let y = g + 1; y <= SEA; y++) G.set(i, y, k, "water");
    /* glow lichen on the trench's steep walls (A, D), seagrass and kelp on the shelf */
    if (steep && depth > 45 && (take === "a" || take === "d") && q < 0.22) G.set(i, g + 1, k, "glow_lichen");
    else if (depth < 22 && q < 0.07) { const n = Math.min(depth - 2, 4 + Math.floor(hash(seed, i, k, 3) * 10)); for (let y = 1; y <= n; y++) G.set(i, g + y, k, y === n ? "kelp" : "kelp_plant"); }
    else if (depth < 22 && q < 0.3) G.set(i, g + 1, k, "seagrass");
    else if (take === "c" && depth > 40 && q < 0.09) G.set(i, g + 1, k, "sea_pickle");
    else if (take !== "c" && depth > 40 && q < 0.006) G.set(i, g + 1, k, "sea_pickle");
  }
  /* features on a jittered 10-block grid: vents, glowing coral trees, wrecks */
  let vents = 0, corals = 0, wrecks = 0;
  for (let ck = 0; ck * 10 < D; ck++) for (let ci = 0; ci * 10 < W; ci++) {
    const i = ci * 10 + Math.floor(hash(seed, ci, ck, 30) * 10), k = ck * 10 + Math.floor(hash(seed, ci, ck, 31) * 10);
    if (i < 3 || k < 3 || i >= W - 3 || k >= D - 3) continue;
    const g = at(i, k), depth = SEA - g, r = hash(seed, ci, ck, 32);
    if (depth < 40) continue;
    let s = hash(seed, ci, ck, 33);
    const rnd = () => (s = hash(seed, ci, ck, Math.floor(s * 1e9)));
    if ((take === "a" && r < 0.3) || (take === "b" && r < 0.5)) { vent(G, i, k, g, take, rnd); vents++; }
    else if (take === "c" && r < 0.55) { coral(G, i, k, g, rnd); corals++; }
  }
  if (take === "d") {
    /* the whale fall in the middle of the plain, wrecks round it */
    const wi = Math.floor(W * 0.5), wk = Math.floor(D * 0.48);
    whale(G, wi, wk, at(wi, wk), Math.min(36, Math.floor(W * 0.3)));
    features.push(`whale@${wi},${wk}`);
    for (let n = 0; n < 5; n++) {
      const a = n * 1.3 + hash(seed, n, 0, 40) * 0.8, rad = W * (0.2 + hash(seed, n, 1, 41) * 0.16);
      const i = Math.round(wi + Math.cos(a) * rad), k = Math.round(wk + Math.sin(a) * rad * 0.8);
      if (i < 10 || k < 10 || i > W - 10 || k > D - 10 || SEA - at(i, k) < 30) continue;
      wreck(G, i, k, at(i, k), hash(seed, n, 2, 42) < 0.5, 16 + Math.floor(hash(seed, n, 3, 43) * 8), seed + n);
      wrecks++;
    }
  }
  if (take === "a") { const wi = Math.floor(W * 0.3), wk = Math.floor(D * 0.52); whale(G, wi, wk, at(wi, wk), Math.min(24, Math.floor(W * 0.2))); features.push(`whale@${wi},${wk}`); }
  if (vents) features.push(`vents:${vents}`);
  if (corals) features.push(`corals:${corals}`);
  if (wrecks) features.push(`wrecks:${wrecks}`);
  /* who lives here: swimmers over the deepest water, the crab on the floor by a wreck */
  const mobs: GenPlace["mobs"] = [];
  const deepSpots: [number, number][] = [];
  for (let k = 8; k < D - 8; k += 6) for (let i = 8; i < W - 8; i += 6) if (SEA - at(i, k) > 50) deepSpots.push([i, k]);
  T.mobs.forEach((kind, n) => {
    const p = deepSpots[Math.floor(hash(seed, n, 5, 50) * deepSpots.length)];
    if (p) mobs.push({ kind, x: p[0] - Math.floor(W / 2) + 0.5, z: p[1] - Math.floor(D / 2) + 0.5, biome: "deepsea" });
  });
  const id = opt.id ?? `deepsea_${take}_${seed}_${size}`;
  return {
    v: 1, id, name: opt.name ?? T.name, biome: "deepsea", note: `${T.note} · from ${T.mods}`, x: -Math.floor(W / 2), z: -Math.floor(D / 2), w: W, d: D, y0, h: G.h, sea: SEA,
    solid: 0, palette: G.pal, data: "", cells: G.cells, biomes: [], mobs, features, take, deepest: SEA - lo,
  };
}

/** A hot vent: a black smoker chimney (basalt, magma on top); in A ringed by tube worms (bone stalks, red tips). */
function vent(G: Grid, i: number, k: number, g: number, take: DeepTake, r: () => number) {
  const n = 4 + Math.floor(r() * (take === "b" ? 10 : 7));
  for (let y = 1; y <= n; y++) {
    const w = y < n / 3 ? 1 : 0;
    for (let a = -w; a <= w; a++) for (let c = -w; c <= w; c++) if (Math.abs(a) + Math.abs(c) <= w) G.set(i + a, g + y, k + c, r() < 0.5 ? "basalt" : "blackstone");
  }
  G.set(i, g + n, k, "magma_block");
  if (take === "b") G.set(i, g + n + 1, k, "magma_block");
  if (take === "a") for (let t = 0; t < 10; t++) {
    const a = Math.round((r() - 0.5) * 7), c = Math.round((r() - 0.5) * 7);
    if (Math.abs(a) < 2 && Math.abs(c) < 2) continue;
    const h = 1 + Math.floor(r() * 3);
    let base = g;
    while (G.get(i + a, base + 1, k + c) !== "minecraft:water" && base < g + 4) base++;
    for (let y = 1; y <= h; y++) G.set(i + a, base + y, k + c, "bone_block");
    G.set(i + a, base + h + 1, k + c, "red_wool");
  }
}

/** A glowing coral tree (C): a prismarine stem that branches, glowing blobs (froglights, sea lanterns) on the tips. */
function coral(G: Grid, i: number, k: number, g: number, r: () => number) {
  const n = 5 + Math.floor(r() * 9), glow = ["pearlescent_froglight", "verdant_froglight", "sea_lantern", "ochre_froglight", "shroomlight"];
  const lamp = glow[Math.floor(r() * glow.length)]!;
  for (let y = 1; y <= n; y++) G.set(i, g + y, k, "dark_prismarine");
  const tips: [number, number, number][] = [[i, g + n + 1, k]];
  for (let b = 0; b < 3 + Math.floor(r() * 3); b++) {
    const dx = Math.round((r() - 0.5) * 2.4), dz = Math.round((r() - 0.5) * 2.4), from = g + 2 + Math.floor(r() * (n - 2)), len = 2 + Math.floor(r() * 4);
    let x = i, y = from, z = k;
    for (let s = 0; s < len; s++) { x += dx; z += dz; y += 1; G.set(x, y, z, "prismarine"); }
    tips.push([x, y + 1, z]);
  }
  for (const [x, y, z] of tips) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (Math.abs(a) + Math.abs(b) + Math.abs(c) <= 1 || r() < 0.25) G.set(x + a, y + b, z + c, lamp);
}

/** A whale fall: a spine along x and arching ribs of bone block, a skull at the front. */
function whale(G: Grid, i: number, k: number, g: number, len: number) {
  const y = g + 1, half = Math.floor(len / 2), end = len - half;
  for (let s = -half; s < end; s++) G.set(i + s, y + 2, k, "bone_block");
  for (let s = -half + 4; s < end - 6; s += 3) {
    const rib = Math.round(5 * Math.sin(((s + half) / Math.max(1, len)) * Math.PI) + 2);
    for (const side of [-1, 1]) for (let t = 0; t <= rib; t++) { const a = (t / rib) * Math.PI * 0.95; G.set(i + s, y + 2 + Math.round(Math.sin(a) * rib * 0.9), k + side * Math.round((1 - Math.cos(a)) * rib * 0.6), "bone_block"); }
  }
  for (let a = 0; a < 5; a++) for (let b = -2; b <= 2; b++) for (let c = 0; c < 3; c++) if (a === 0 || a === 4 || Math.abs(b) === 2 || c === 2) G.set(i + end + a, y + c, k + b, "bone_block");
}

/** A sunken hull on its side: spruce planks with holes, a broken mast, a sea lantern still lit. */
function wreck(G: Grid, i: number, k: number, g: number, along: boolean, L: number, seed: number) {
  const y = g + 1, tilt = 1, half = Math.floor(L / 2), end = L - half;
  for (let a = -half; a < end; a++) for (let b = -3; b <= 3; b++) for (let t = 0; t < 6; t++) {
    const taper = Math.max(0, Math.abs(a) - (L / 2 - 4)) * 0.8;
    const r = 3 - taper;
    if (Math.abs(b) > r) continue;
    const hull = Math.abs(b) >= r - 0.6 || t === 0;
    if (!hull || hash(seed, a, b, t) < 0.2) continue;
    G.set(i + (along ? a : b), y + t + Math.round((b / 3) * tilt), k + (along ? b : a), t === 5 ? "dark_oak_planks" : "spruce_planks");
  }
  for (let t = 1; t < 7; t++) G.set(i + (along ? 0 : t), y + t, k + (along ? t : 0), "spruce_log");
  G.set(i + (along ? 3 : 0), y + 1, k + (along ? 0 : 3), "sea_lantern");
  G.set(i - (along ? 4 : 0), y + 1, k - (along ? 0 : 4), "chest");
}

