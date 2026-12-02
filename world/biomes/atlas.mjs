/**
 * 🌳 BIOMES: the atlas of one real seed. Reads the generated region files, samples the surface biome every 4 blocks,
 * draws `public/places/map.png` (one pixel per 4 blocks, biome colour shaded by height) and picks the best spot of each
 * biome group: the 96-block square most filled with it, nearest the middle, plus the structures the server's
 * `/locate` found (`--locate locate.json`: {"village_desert":[x,z], "shipwreck":[x,z], …}) and the biggest cave.
 *
 *   node world/biomes/atlas.mjs <worldDir> --seed <seed> --x0 -768 --z0 -768 --size 1536 [--locate locate.json] [--version 26.3]
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { World } from "./mc.mjs";
import { NOT_GROUND } from "./extract.mjs";

export const GROUPS = [
  { group: "plains", name: "Plains & meadow", re: /^(plains|sunflower_plains|meadow)$/, colour: "#8db360", mobs: ["cow", "creeper", "villager"] },
  { group: "forest", name: "Forest (oak & birch)", re: /^(forest|birch_forest|flower_forest|old_growth_birch_forest|dark_forest)$/, colour: "#056621", mobs: ["cow", "creeper"] },
  { group: "jungle", name: "Jungle", re: /^(jungle|sparse_jungle|bamboo_jungle)$/, colour: "#537b09", mobs: ["orangutan", "creeper"] },
  { group: "desert", name: "Desert", re: /^desert$/, colour: "#fa9418", mobs: ["creeper", "villager"] },
  { group: "savanna", name: "Savanna (acacia)", re: /^(savanna|savanna_plateau|windswept_savanna)$/, colour: "#bdb25f", mobs: ["mammoth", "cow"] },
  { group: "taiga", name: "Taiga & snow", re: /^(taiga|snowy_taiga|old_growth_pine_taiga|old_growth_spruce_taiga|snowy_plains|grove|ice_spikes)$/, colour: "#0b6659", mobs: ["mammoth", "creeper"] },
  { group: "swamp", name: "Swamp", re: /^(swamp|mangrove_swamp)$/, colour: "#07f9b2", mobs: ["creeper"] },
  { group: "steppe", name: "Steppe (cold grass)", re: /^(windswept_hills|windswept_gravelly_hills|windswept_forest|snowy_plains|plains)$/, colour: "#606060", mobs: ["mammoth"] },
  { group: "mountains", name: "Mountains", re: /^(stony_peaks|jagged_peaks|frozen_peaks|snowy_slopes|windswept_hills|windswept_gravelly_hills)$/, colour: "#a0a0a0", mobs: ["spider"] },
  { group: "beach", name: "Beach", re: /^(beach|snowy_beach|stony_shore)$/, colour: "#fade55", mobs: ["crab"] },
  { group: "ocean", name: "Ocean", re: /^(ocean|deep_ocean|cold_ocean|deep_cold_ocean|lukewarm_ocean|deep_lukewarm_ocean)$/, colour: "#000070", mobs: ["shark", "kraken"] },
  { group: "reef", name: "Warm reef", re: /^(warm_ocean)$/, colour: "#0000ac", mobs: ["crab", "shark"] },
];
const EXTRA_COLOUR = { river: "#3050e0", frozen_river: "#a0a0ff", frozen_ocean: "#7070d6", deep_frozen_ocean: "#404090", mushroom_fields: "#ff00ff", badlands: "#d94515", wooded_badlands: "#b09765", eroded_badlands: "#ff6d3d", cherry_grove: "#f0a8d0", pale_garden: "#a0a898", lush_caves: "#40a040", dripstone_caves: "#806050", deep_dark: "#102030" };

export function groupOf(biome) { const b = biome.replace(/^minecraft:/, ""); return GROUPS.find((g) => g.group !== "steppe" && g.re.test(b))?.group ?? null; }
export function colourOfBiome(biome) {
  const b = biome.replace(/^minecraft:/, "");
  return GROUPS.find((g) => g.group !== "steppe" && g.re.test(b))?.colour ?? EXTRA_COLOUR[b] ?? "#777777";
}

/** Samples every 4 blocks: biome name, ground y, water top or null. */
export function sample(world, x0, z0, size, step = 4) {
  const n = size / step, biomes = [], ground = new Int16Array(n * n), wet = new Uint8Array(n * n);
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
    const x = x0 + a * step + 2, z = z0 + b * step + 2;
    const c = world.chunk(Math.floor(x / 16), Math.floor(z / 16));
    if (!c) { biomes.push(null); continue; }
    const lx = ((x % 16) + 16) % 16, lz = ((z % 16) + 16) % 16;
    let y = c.top(lx, lz) ?? 0;
    let water = false;
    while (y > -64) { const nm = c.block(lx, y, lz).split("|")[0]; if (/water|kelp|seagrass|bubble/.test(nm)) water = true; if (!NOT_GROUND.test(nm)) break; y--; }
    ground[b * n + a] = y; wet[b * n + a] = water ? 1 : 0;
    biomes.push(c.biome(lx, Math.max(y, 62), lz) ?? "minecraft:plains");
  }
  return { n, step, biomes, ground, wet };
}

/** The biggest cave under a spot: air cells between y -40 and the ground minus 8, in a 64-block square (sampled). */
function caveAir(world, x, z) {
  let air = 0;
  for (let dz = -32; dz < 32; dz += 4) for (let dx = -32; dx < 32; dx += 4) for (let y = -40; y < 40; y += 2) {
    const b = world.block(x + dx, y, z + dz);
    if (b === "minecraft:cave_air" || b === "minecraft:air") air++;
  }
  return air;
}

export async function buildAtlas(world, { seed, x0, z0, size, locate = {}, version = "26.3", why = "" }) {
  const s = sample(world, x0, z0, size);
  const { n, step } = s;
  /* map picture */
  const px = Buffer.alloc(n * n * 3);
  for (let i = 0; i < n * n; i++) {
    const bm = s.biomes[i];
    const hex = bm ? colourOfBiome(bm) : "#000000";
    let r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    const shade = s.wet[i] ? 0.85 : Math.max(0.65, Math.min(1.35, 1 + (s.ground[i] - 70) / 90));
    r = Math.min(255, r * shade); g = Math.min(255, g * shade); b = Math.min(255, b * shade);
    px[i * 3] = r; px[i * 3 + 1] = g; px[i * 3 + 2] = b;
  }
  fs.mkdirSync(path.join("public", "places"), { recursive: true });
  await sharp(px, { raw: { width: n, height: n, channels: 3 } }).resize(n * 2, n * 2, { kernel: "nearest" }).png().toFile(path.join("public", "places", "map.png"));
  /* best square per group: fraction of its 4-block cells in the group (window 96 = 24 cells), with a small pull to the middle */
  const win = 24, half = win / 2;
  const spots = [];
  const counts = {};
  for (const b of s.biomes) if (b) counts[b] = (counts[b] ?? 0) + 1;
  for (const G of GROUPS) {
    let best = null;
    for (let cb = half; cb < n - half; cb += 2) for (let ca = half; ca < n - half; ca += 2) {
      let hit = 0, land = 0;
      for (let b = cb - half; b < cb + half; b++) for (let a = ca - half; a < ca + half; a++) {
        const bm = s.biomes[b * n + a];
        if (bm && G.re.test(bm.replace(/^minecraft:/, ""))) hit++;
        if (!s.wet[b * n + a]) land++;
      }
      let score = hit / (win * win);
      /* land groups want dry ground; the steppe wants flat cold grass */
      if (!/ocean|reef/.test(G.group)) score *= 0.5 + 0.5 * (land / (win * win));
      const x = x0 + ca * step, z = z0 + cb * step;
      score -= Math.hypot(x, z) / 40000;
      if (!best || score > best.score) best = { score, x, z, hit: hit / (win * win) };
    }
    if (best && best.hit > 0.3) spots.push({ id: G.group, name: G.name, biome: G.group, group: G.group, x: best.x, z: best.z, note: `${Math.round(best.hit * 100)}% ${G.name.toLowerCase()}`, mobs: G.mobs });
  }
  /* structures from the server's /locate */
  const named = { village_desert: ["desert_village", "Desert village", "desert", ["villager", "creeper"]], shipwreck: ["shipwreck", "Shipwreck", "ocean", ["crab", "shark"]], village_plains: ["plains_village", "Plains village", "plains", ["villager", "cow"]], village_savanna: ["savanna_village", "Savanna village", "savanna", ["villager", "mammoth"]], village_taiga: ["taiga_village", "Taiga village", "taiga", ["villager"]], village_snowy: ["snowy_village", "Snowy village", "taiga", ["villager"]], jungle_pyramid: ["jungle_temple", "Jungle temple", "jungle", ["orangutan"]], desert_pyramid: ["desert_temple", "Desert temple", "desert", ["creeper"]], swamp_hut: ["swamp_hut", "Swamp hut", "swamp", ["creeper"]], ocean_ruin_warm: ["warm_ruin", "Warm ocean ruin", "reef", ["crab"]] };
  for (const [k, v] of Object.entries(locate)) {
    const d = named[k];
    if (!d || !Array.isArray(v)) continue;
    const [x, z] = v;
    if (x < x0 + 48 || z < z0 + 48 || x > x0 + size - 48 || z > z0 + size - 48) continue;
    spots.push({ id: d[0], name: d[1], biome: d[2], group: d[2], x, z, note: `${d[1].toLowerCase()} (real structure)`, mobs: d[3] });
  }
  /* biggest cave: test a grid of mountain/land spots */
  let cave = null;
  for (let z = z0 + 64; z <= z0 + size - 64; z += 96) for (let x = x0 + 64; x <= x0 + size - 64; x += 96) {
    const a = caveAir(world, x, z);
    if (!cave || a > cave.a) cave = { a, x, z };
  }
  if (cave) spots.push({ id: "big_cave", name: "Big cave", biome: "cave", group: "cave", x: cave.x, z: cave.z, note: `the most open cave found (${cave.a} air samples)`, mobs: ["spider"] });
  const atlas = { seed: String(seed), version, why, map: { file: "map.png", x0, z0, size, scale: step / 2 }, spots, biomes: counts };
  fs.writeFileSync(path.join("public", "places", "atlas.json"), JSON.stringify(atlas, null, 1));
  return atlas;
}

if (process.argv[1] && /atlas\.mjs$/.test(process.argv[1])) {
  const a = process.argv.slice(2);
  const opt = (k, d) => { const i = a.indexOf(`--${k}`); return i >= 0 ? a[i + 1] : d; };
  const locate = opt("locate", null) ? JSON.parse(fs.readFileSync(opt("locate"), "utf8")) : {};
  const at = await buildAtlas(new World(a[0]), { seed: opt("seed", "?"), x0: +opt("x0", -768), z0: +opt("z0", -768), size: +opt("size", 1536), locate, version: opt("version", "26.3"), why: opt("why", "") });
  for (const s of at.spots) console.log(`${s.id.padEnd(16)} ${String(s.x).padStart(6)} ${String(s.z).padStart(6)}  ${s.note}`);
}
