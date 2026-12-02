/**
 * 🌳 BIOMES: cut one place out of a real Minecraft world into `public/places/<id>.json`, the file the sandbox's
 * "Load place" picker reads. Blocks are kept as a palette + run-length codes (y, then z, then x), so stone and air
 * cost almost nothing. The window goes from `depth` blocks under the lowest ground (J: "6-7 blocks of depth") up to
 * the tallest thing there (trees), or down to `floor` for a cave place.
 *
 *   node world/biomes/extract.mjs <worldDir> <id> <x> <z> [--size 96] [--depth 8] [--floor <y>] [--name "…"] [--biome jungle]
 */
import fs from "node:fs";
import path from "node:path";
import { World, AIRISH } from "./mc.mjs";

/** Blocks that are not the ground's top: plants, leaves, logs, water and such (ground = first solid under them). */
export const NOT_GROUND = /(air|water|lava|leaves|log|wood|grass$|short_grass|tall_grass|fern|flower|poppy|dandelion|tulip|orchid|allium|bluet|daisy|cornflower|lily|rose|peony|lilac|sunflower|bush|sapling|vine|kelp|seagrass|sea_pickle|coral(?!_block)|snow$|cactus|bamboo|sugar_cane|mushroom(?!_block)|berry|azalea|moss_carpet|carpet|torch|lantern|propagule|dripleaf|spore|hanging|lichen|roots$|pumpkin|melon|bubble_column|cobweb|pointed_dripstone|leaf_litter|wildflowers|firefly|cactus_flower)/;

function varint(out, n) { while (n >= 128) { out.push((n & 127) | 128); n = Math.floor(n / 128); } out.push(n); }

export function extract(world, { id, x, z, size = 96, depth = 8, floor = null, name = id, biome = "", note = "" }) {
  const x0 = Math.round(x - size / 2), z0 = Math.round(z - size / 2);
  let lowGround = Infinity, high = -Infinity;
  const tops = [];
  for (let k = 0; k < size; k++) for (let i = 0; i < size; i++) {
    const c = world.chunk(Math.floor((x0 + i) / 16), Math.floor((z0 + k) / 16));
    if (!c) throw new Error(`chunk at ${x0 + i},${z0 + k} is not generated`);
    const lx = (((x0 + i) % 16) + 16) % 16, lz = (((z0 + k) % 16) + 16) % 16;
    const t = c.top(lx, lz);
    let g = t;
    while (g !== null && g > -64 && NOT_GROUND.test(c.block(lx, g, lz).split("|")[0])) g--;
    tops.push(g);
    if (g !== null) lowGround = Math.min(lowGround, g);
    if (t !== null) high = Math.max(high, t);
  }
  const y0 = Math.max(-64, floor ?? lowGround - depth + 1), y1 = Math.min(319, high + 1);
  const h = y1 - y0 + 1;
  const pal = ["minecraft:air"], ix = new Map([["minecraft:air", 0]]);
  const out = [];
  let run = 0, cur = -1, solid = 0;
  const push = () => { if (run) { varint(out, run); varint(out, cur); } };
  for (let y = y0; y <= y1; y++) for (let k = 0; k < size; k++) for (let i = 0; i < size; i++) {
    let b = world.block(x0 + i, y, z0 + k) ?? "minecraft:air";
    if (AIRISH.has(b)) b = "minecraft:air";
    let p = ix.get(b);
    if (p === undefined) { p = pal.length; pal.push(b); ix.set(b, p); }
    if (p) solid++;
    if (p === cur) run++; else { push(); cur = p; run = 1; }
  }
  push();
  return {
    v: 1, id, name, biome, note, x: x0, z: z0, w: size, d: size, y0, h,
    sea: 62, solid, palette: pal, data: Buffer.from(out).toString("base64"),
  };
}

if (process.argv[1] && /extract.mjs$/.test(process.argv[1])) {
  const a = process.argv.slice(2);
  const opt = (k, d) => { const i = a.indexOf(`--${k}`); return i >= 0 ? a[i + 1] : d; };
  const [dir, id, x, z] = a;
  const p = extract(new World(dir), { id, x: +x, z: +z, size: +opt("size", 96), depth: +opt("depth", 8), floor: opt("floor", null) === null ? null : +opt("floor"), name: opt("name", id), biome: opt("biome", ""), note: opt("note", "") });
  const f = path.join("public", "places", `${id}.json`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(p));
  console.log(`${f}: ${p.w}x${p.d}x${p.h} from y ${p.y0}, ${p.palette.length} kinds, ${p.solid} blocks, ${fs.statSync(f).size} bytes`);
}
