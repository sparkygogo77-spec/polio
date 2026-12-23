/**
 * 🎪 SANDSTAGE (J, 13 Dec 2026): where a round stands in the sandbox. No page and no three.js (tests/sandstage-rules.mjs
 * runs this file as it is).
 *   things            the anvil ("this wouldnt be over the anvil like every other model too")
 *   creatures, people the ground, at their own size
 *   a croc fight      its own place: one pond, a ledge for each, where dirt meets sand
 */
import { biomeAt, generatePlace, hash, heightAt, SEA, type Biome, type GenPlace } from "../creatures/biomegen.ts";
import { onAnvil } from "../models/anvil/items.ts";

export type Where = "anvil" | "ground" | "pond" | "place";
const pathOf = (url: string) => { try { return new URL(url, "http://x").searchParams.get("path") ?? url; } catch { return url; } };
export const isDuel = (url: string) => /(^|[\\/])_duels[\\/]/i.test(decodeURIComponent(pathOf(url)));
export const isPond = (url: string) => isDuel(url) && /croc/i.test(decodeURIComponent(pathOf(url)));
export const VESSEL_MARGIN = 4;
export function isSeaVessel(url: string) {
  let path = pathOf(url);
  try { path = decodeURIComponent(path); } catch { /* A literal percent in a file name. */ }
  return /hijacked|superyacht|yacht|cruise|battleship|warship|galleon|boat/i.test(path);
}
/** "…/_duels/duel_trex_mammoth.glb" → "trex_mammoth". */
export const fightOf = (url: string): string | null => (isDuel(url) ? (/duel_([a-z0-9_]+?)\.glb/i.exec(decodeURIComponent(pathOf(url)))?.[1]?.toLowerCase() ?? null) : null);
export function whereOf(items: readonly { name: string; url: string; clip?: string; sound?: string }[]): Where {
  /* 🔊 SOUNDEAR: a sound is judged close up on its one move, so its model stands over the anvil, framed */
  if (items.some((x) => x.sound)) return "anvil";
  if (items.length && items.every((x) => isPond(x.url))) return "pond";
  if (items.length && items.every((x) => isSeaVessel(x.url))) return "place";
  /* 🎪 SANDSTAGE2: every other fight has a place of its own too, when the round is all one fight */
  const f = items.length ? fightOf(items[0]!.url) : null;
  if (f && items.every((x) => fightOf(x.url) === f)) return "place";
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
export type Ledge = { x: number; z: number; /** the way out of the water */ out: number; /** 🎪 SANDSTAGE2: how far the fight runs from its spot, and where along `out` its middle is */ reach?: number; mid?: number };
export const ledges = (n: number): Ledge[] => { const R = pondR(n); return Array.from({ length: n }, (_, i) => { const out = (i / n) * Math.PI * 2 + 0.2; return { x: Math.cos(out) * R, z: Math.sin(out) * R, out, reach: 15, mid: -2 }; }); };

/* ------------------------------------------------------------------------------- 🎪 SANDSTAGE2: every fight's place */

/**
 * J (13 Dec): "slide the sandbox over to a completely new one, lets make sandbox environments unique … a space that blends
 * in magically into the existing biome". Each fight is found a spot of the seeded world where its creatures would live,
 * and a clearing is made there, levelled at the land's own height and easing back into it; the sea fight gets open
 * water. Each option of the round stands on its own spot round the middle, its fight running out from it, so none crosses
 * another. `reach`: how far the fight's file runs from its middle (read off its .duel.json, the far throws trimmed).
 */
export type Arena = { id: string; name: string; sea: boolean; biomes: Biome[]; reach: number; gap: number };
const ARENAS: Record<string, Omit<Arena, "id">> = {
  bigfoot_wolf: { name: "The pine clearing", sea: false, biomes: ["taiga", "forest", "birch_forest"], reach: 7, gap: 7 },
  godzilla_trex: { name: "The open plain", sea: false, biomes: ["plains", "savanna", "steppe"], reach: 48, gap: 22 },
  megalodon_kraken: { name: "The deep water", sea: true, biomes: ["deep_ocean", "ocean"], reach: 32, gap: 12 },
  theropod_lizardman: { name: "The jungle clearing", sea: false, biomes: ["jungle", "swamp"], reach: 25, gap: 8 },
  theropod_trex: { name: "The jungle edge", sea: false, biomes: ["jungle", "forest"], reach: 28, gap: 12 },
  trex_mammoth: { name: "The cold steppe", sea: false, biomes: ["snowy", "steppe", "taiga"], reach: 34, gap: 12 },
  wolves_mammoth: { name: "The snowfield", sea: false, biomes: ["snowy", "taiga", "steppe"], reach: 16, gap: 11 },
  wasp_villager: { name: "The meadow", sea: false, biomes: ["plains", "birch_forest", "forest"], reach: 10, gap: 6 },
  zombie_villager: { name: "The field edge", sea: false, biomes: ["plains", "savanna"], reach: 8, gap: 6 },
};
export function arenaOf(url: string): Arena | null {
  if (isSeaVessel(url)) return { id: "hijacked_sea", name: "The open ocean", sea: true, biomes: ["deep_ocean", "ocean"], reach: 58, gap: 44 };
  const id = fightOf(url); if (!id) return null;
  const a = ARENAS[id] ?? { name: "The clearing", sea: false, biomes: ["plains", "forest", "savanna", "steppe"] as Biome[], reach: 16, gap: 9 };
  return { id, ...a };
}
/** The ring the options stand on: far enough out that each fight still has `gap` of its own where it runs furthest in
 *  (a fight runs about 0.7 of its reach inwards), so ten T-rexes never crowd the middle. */
export const ringR = (a: Arena, n: number) => Math.ceil(Math.max((n * a.gap) / (2 * Math.PI) + a.reach * 0.7, 10));
/** Where each option stands, facing out: the fight's +x runs along `out`, so it lies across the ring, never along it. */
export const spotsOf = (a: Arena, n: number): Ledge[] => { const R = ringR(a, n); return Array.from({ length: n }, (_, i) => { const out = (i / n) * Math.PI * 2 + 0.2; return { x: Math.cos(out) * R, z: Math.sin(out) * R, out, reach: a.reach, mid: 0 }; }); };
/** How far the place reaches past the ring before it eases back into the land. */
export const clearR = (a: Arena, n: number) => ringR(a, n) + (a.id === "hijacked_sea" ? a.reach + VESSEL_MARGIN : Math.max(6, a.reach * 0.6));

/** A spot of the seeded world whose land round it, out to `r`, is the fight's own: level for a land fight, deep for the sea. */
export function arenaSpot(a: Arena, seed: number, r: number): { x: number; z: number } {
  let best = { x: 0, z: 0, s: 1e9 };
  let seaFallback = { x: 0, z: 0, hi: 1e9 };
  for (const reach of [2600, 6000]) {
    for (let x = -reach; x <= reach; x += 64) for (let z = -reach; z <= reach; z += 64) {
      if (!a.biomes.includes(biomeAt(seed, x, z))) continue;
      let own = 0, lo = 1e9, hi = -1e9;
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * Math.PI * 2;
        for (const rad of a.sea ? [r * 0.5, r] : [r]) {
          const u = x + Math.cos(t) * rad, v = z + Math.sin(t) * rad, h = heightAt(seed, u, v);
          if (rad === r && a.biomes.includes(biomeAt(seed, u, v))) own++;
          lo = Math.min(lo, h); hi = Math.max(hi, h);
        }
      }
      const h0 = heightAt(seed, x, z);
      hi = Math.max(hi, h0);
      if (a.sea && hi < seaFallback.hi) seaFallback = { x, z, hi };
      /* land: above the sea all round; sea: deep enough to float vessels all round */
      if (a.sea ? hi > SEA - 3 : lo < SEA + 1 || h0 < SEA + 1) continue;
      const s = (16 - own) * 4 + (a.sea ? hi - SEA : hi - lo);
      if (s < best.s) best = { x, z, s };
    }
    if (best.s < 1e9) break;
  }
  return best.s < 1e9 ? best : (a.sea && seaFallback.hi < 1e9 ? { x: seaFallback.x, z: seaFallback.z } : best);
}

/** The land of a fight: its own biome, a clearing (or open water) in the middle of it. The middle is the sandbox's 0, 0. */
export function arenaPlace(a: Arena, n: number, seed = 11): GenPlace & { level: number } {
  const C = clearR(a, n), at = arenaSpot(a, seed, C);
  // The outermost hull must fit even when a large ring exceeds the usual 256-block cutout.
  const size = a.id === "hijacked_sea" ? Math.ceil(C / 8) * 16 : Math.min(256, Math.ceil(2 * (C + 30) / 16) * 16);
  const f = generatePlace(seed, at.x, at.z, size, { id: `arena_${a.id}_${n}_${seed}`, name: a.name });
  if (a.sea) {
    /* Guarantee open deep ocean across the entire vessel basin so no yacht/boat ever beaches on shore or islands */
    const idx = (i: number, j: number, k: number) => (j * f.d + k) * f.w + i;
    const pid = (s: string) => { const m = `minecraft:${s}`; let p = f.palette.indexOf(m); if (p < 0) p = f.palette.push(m) - 1; return p; };
    const air = pid("air"), water = pid("water"), sand = pid("sand"), gravel = pid("gravel");
    const seaJ = Math.max(4, Math.min(f.h - 2, f.sea - f.y0));
    const bedJ = Math.max(1, seaJ - 10);
    const vegetation = f.palette.map(name => /leaves|log|tree|grass|_(wood|stem)$/.test(name));
    for (let k = 0; k < f.d; k++) for (let i = 0; i < f.w; i++) {
      if (a.id === "hijacked_sea") for (let j = 0; j <= bedJ; j++) {
        const q = idx(i, j, k);
        if (vegetation[f.cells[q]!]) f.cells[q] = sand;
      }
      for (let j = seaJ + 1; j < f.h; j++) f.cells[idx(i, j, k)] = air;
      for (let j = bedJ + 1; j <= seaJ; j++) f.cells[idx(i, j, k)] = water;
      const topBed = f.cells[idx(i, bedJ, k)]!;
      const name = f.palette[topBed] ?? "";
      if (/air$|water|grass|dirt|leaves|log|sand/.test(name)) {
        f.cells[idx(i, bedJ, k)] = hash(seed, i, k, 9) < 0.35 ? gravel : sand;
      }
    }
    return Object.assign(f, { level: SEA + 1 - f.sea, mobs: [] });
  }
  const ox = Math.floor(f.w / 2), oz = Math.floor(f.d / 2), idx = (i: number, j: number, k: number) => (j * f.d + k) * f.w + i;
  const solid = (p: number) => { const s = f.palette[p]!; return /grass_block/.test(s) || !/air$|water|leaves|log|grass$|fern|flower|poppy|dandelion|bush|cane|cactus|tulip|daisy|orchid|cornflower|bluet|allium|lily|seagrass|kelp|vine|mushroom|azalea|snow$/.test(s); };
  const groundJ = (i: number, k: number) => { for (let j = f.h - 1; j >= 0; j--) if (solid(f.cells[idx(i, j, k)]!)) return j; return 0; };
  const ring: number[] = [];
  for (let i = 0; i < 48; i++) { const t = (i / 48) * Math.PI * 2; ring.push(groundJ(Math.max(0, Math.min(f.w - 1, Math.round(ox + Math.cos(t) * C))), Math.max(0, Math.min(f.d - 1, Math.round(oz + Math.sin(t) * C))))); }
  const L = Math.max(7, ring.sort((p, q) => p - q)[24]!), air = f.palette.indexOf("minecraft:air") >= 0 ? f.palette.indexOf("minecraft:air") : f.palette.push("minecraft:air") - 1;
  const lift = new Uint16Array(f.h);
  for (let k = 0; k < f.d; k++) for (let i = 0; i < f.w; i++) {
    const x = i + 0.5 - ox, z = k + 0.5 - oz, r = Math.hypot(x, z), t = Math.atan2(z, x);
    /* the clearing's edge wanders, as a meadow's does */
    const d = r - (C + (0.5 + 0.5 * Math.sin(t * 4 + 0.7)) * 4 + hash(seed, Math.floor(t * 8), 3) * 2);
    if (d > 26) continue;
    const g = groundJ(i, k), top = f.cells[idx(i, g, k)]!, ease = smooth(d / 24), to = Math.round(L + (g - L) * ease), by = to - g;
    for (let j = 0; j < f.h; j++) lift[j] = f.cells[idx(i, j, k)]!;
    for (let j = 0; j < f.h; j++) { const from = j - by; f.cells[idx(i, j, k)] = from < 0 ? lift[0]! : from >= f.h ? air : lift[from]!; }
    /* inside: open ground (no trunk or crown in a fight's way), its own top block; a few plants left at the rim */
    if (d < 0) { for (let j = to + 1; j < f.h; j++) if (d < -3 || hash(seed, x, z, j) > 0.15 || !/grass$|fern|flower|poppy|dandelion|snow$/.test(f.palette[f.cells[idx(i, j, k)]!]!)) f.cells[idx(i, j, k)] = air; f.cells[idx(i, to, k)] = top; }
  }
  return Object.assign(f, { level: L + f.y0 + 1 - f.sea, mobs: [] });
}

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
