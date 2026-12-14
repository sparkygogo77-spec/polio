/**
 * 🎪 SANDSTAGE (J, 13 Dec 2026): where a round stands in the sandbox. No page and no three.js (tests/sandstage-rules.mjs
 * runs this file as it is).
 *   things            the anvil ("this wouldnt be over the anvil like every other model too")
 *   creatures, people the ground, at their own size
 *   a croc fight      its own place: one pond, a ledge for each, where dirt meets sand
 */
import { biomeAt, generatePlace, hash, heightAt, type Biome, type GenPlace } from "../creatures/biomegen.ts";
import { onAnvil } from "../models/anvil/items.ts";

export type Where = "anvil" | "ground" | "pond";
const pathOf = (url: string) => { try { return new URL(url, "http://x").searchParams.get("path") ?? url; } catch { return url; } };
export const isDuel = (url: string) => /(^|[\\/])_duels[\\/]/i.test(decodeURIComponent(pathOf(url)));
export const isPond = (url: string) => isDuel(url) && /croc/i.test(pathOf(url));
export function whereOf(items: readonly { name: string; url: string; clip?: string; sound?: string }[]): Where {
  /* 🔊 SOUNDEAR: a sound is judged close up on its one move, so its model stands over the anvil, framed */
  if (items.some((x) => x.sound)) return "anvil";
  if (items.length && items.every((x) => isPond(x.url))) return "pond";
  const alive = items.filter((x) => isDuel(x.url) || !onAnvil(x.name, x.url)).length;
  return alive * 2 > items.length ? "ground" : "anvil";
}
/** The living croc of the fight file: let go, it joins the sandbox as any creature does. */
export const freeCroc = (url: string) => url.replace(/_duels(%2F|%5C|\/|\\)duel_croc_\w+?\.glb/i, "croc$1rn_croc_r3_t1_kept.glb");

/* ---------------------------------------------------------------------------------------------------------- the pond */

/** In the fight file the bank runs out along +x from 0 and the water lies at -x: the croc starts 15 back from the edge. */
export const START = 15, GAP = 5.2, BACK = 8;
/** The pond's reach: the crocs, 15 in from the edge, still swim `GAP` apart. */
export const pondR = (n: number) => Math.max(START + 5, Math.ceil(START + (n * GAP) / (2 * Math.PI)));
export type Ledge = { x: number; z: number; /** the way out of the water */ out: number };
export const ledges = (n: number): Ledge[] => { const R = pondR(n); return Array.from({ length: n }, (_, i) => { const out = (i / n) * Math.PI * 2 + 0.2; return { x: Math.cos(out) * R, z: Math.sin(out) * R, out }; }); };

const DRY: Biome[] = ["desert", "beach"], GREEN: Biome[] = ["plains", "savanna", "forest", "steppe"];
/** A spot of the seeded world where green land meets sand, dry and near level. */
export function borderSpot(seed: number, reach = 2600): { x: number; z: number } {
  let best = { x: 0, z: 0, s: 1e9 };
  for (let x = -reach; x <= reach; x += 48) for (let z = -reach; z <= reach; z += 48) {
    const at = biomeAt(seed, x, z); if (!GREEN.includes(at) && !DRY.includes(at)) continue;
    let dry = 0, green = 0, lo = 1e9, hi = -1e9, bad = 0;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, u = x + Math.cos(a) * 40, v = z + Math.sin(a) * 40, b = biomeAt(seed, u, v), h = heightAt(seed, u, v); if (DRY.includes(b)) dry++; else if (GREEN.includes(b)) green++; else bad++; lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (!dry || !green || lo < 64) continue;
    const s = hi - lo + bad * 6 + Math.abs(dry - green) * 0.8;
    if (s < best.s) best = { x, z, s };
  }
  return best;
}
const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** The land with a pond in it for `n` crocodiles. The middle of the pond is the sandbox's 0, 0. */
export function pondPlace(n: number, seed = 11, size = 176): GenPlace & { level: number } {
  const at = borderSpot(seed), f = generatePlace(seed, at.x, at.z, size, { id: `pond_${n}_${seed}`, name: "The crocodile pond" });
  const R = pondR(n), ox = Math.floor(f.w / 2), oz = Math.floor(f.d / 2), where = ledges(n), idx = (i: number, j: number, k: number) => (j * f.d + k) * f.w + i;
  const id = (s: string) => { const m = `minecraft:${s}`; let p = f.palette.indexOf(m); if (p < 0) p = f.palette.push(m) - 1; return p; };
  const solidName = (p: number) => !/air$|water|leaves|log|grass$|fern|flower|poppy|dandelion|bush|cane|cactus|tulip|daisy|orchid|cornflower|bluet|allium|lily|seagrass|kelp|vine|mushroom|azalea/.test(f.palette[p]!) || /grass_block/.test(f.palette[p]!);
  const groundJ = (i: number, k: number) => { for (let j = f.h - 1; j >= 0; j--) if (solidName(f.cells[idx(i, j, k)]!)) return j; return 0; };
  const ring: number[] = [];
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; ring.push(groundJ(Math.round(ox + Math.cos(a) * (R + 10)), Math.round(oz + Math.sin(a) * (R + 10)))); }
  /* the bank's top block: the middle height of the land round it */
  const L = Math.max(7, ring.sort((a, b) => a - b)[24]!);
  const air = id("air"), water = id("water"), sand = id("sand"), dirt = id("dirt"), coarse = id("coarse_dirt"), gravel = id("gravel"), clay = id("clay"), reed = id("sugar_cane");
  const lift = new Uint16Array(f.h);
  for (let k = 0; k < f.d; k++) for (let i = 0; i < f.w; i++) {
    const x = i + 0.5 - ox, z = k + 0.5 - oz, r = Math.hypot(x, z), a = Math.atan2(z, x); if (r > R + 40) continue;
    /* round each ledge the edge is where the fight needs it; between them it wanders outward */
    const off = Math.min(...where.map((l) => Math.abs(Math.atan2(Math.sin(a - l.out), Math.cos(a - l.out))))) * R;
    const free = smooth((off - 2.6) / 3), wob = (0.5 + 0.5 * Math.sin(a * 5 + 1.3)) * 2.4 + hash(seed, Math.floor(a * 9), 7) * 1.6;
    const d = r - (R + free * wob), h = hash(seed, x * 2, z * 2, 5), g = groundJ(i, k);
    if (d < 0) {
      const bed = L - (d > -1.4 && free > 0.5 ? 2 : 4);
      for (let j = L + 1; j < f.h; j++) f.cells[idx(i, j, k)] = air;
      for (let j = bed + 1; j <= L; j++) f.cells[idx(i, j, k)] = water;
      for (let j = 0; j <= bed; j++) f.cells[idx(i, j, k)] = j === bed ? (h < 0.18 ? clay : h < 0.4 ? gravel : sand) : dirt;
      continue;
    }
    /* level at the bank, then the land's own height again */
    const t = smooth((d - BACK) / 22), to = Math.round(L + (g - L) * t), by = to - g, top = f.cells[idx(i, g, k)]!;
    for (let j = 0; j < f.h; j++) lift[j] = f.cells[idx(i, j, k)]!;
    for (let j = 0; j < f.h; j++) { const from = j - by; f.cells[idx(i, j, k)] = from < 0 ? dirt : from >= f.h ? air : lift[from]!; }
    if (d < BACK) for (let j = to + 1; j < f.h; j++) f.cells[idx(i, j, k)] = air;
    /* sand at the water, then bare dirt, then whatever grows there: each edge broken up as the game breaks it */
    const e = d + (h - 0.5) * 3.2;
    if (e < 2.6) { f.cells[idx(i, to, k)] = sand; if (to > 0) f.cells[idx(i, to - 1, k)] = sand; }
    else if (e < 5.2) f.cells[idx(i, to, k)] = h < 0.45 ? coarse : dirt;
    else if (e < 8 && h < 0.4) f.cells[idx(i, to, k)] = dirt; else f.cells[idx(i, to, k)] = top;
    if (d < 1.1 && free > 0.9 && h > 0.72 && to + 3 < f.h) for (let j = 1; j <= (h > 0.86 ? 3 : 2); j++) f.cells[idx(i, to + j, k)] = reed;
  }
  return Object.assign(f, { level: L + f.y0 + 1 - f.sea, mobs: [] });
}
