/**
 * 🗂 ENVSPACES (J, 11 Dec 2026: "I want a dynamic environment that actively generates worlds in which our mod has a
 * gauranteed chance to spawn in the dynamics that i ask for, a spider and some villagers would spawn a village real
 * simulated scenario with a matching biome and everything and the spider ofcourse, is in the closest possible cave in
 * relation nearly directly under the village").
 *
 * Two steps, both import-free apart from the seeded biome world (`creatures/biomegen.ts`), so Node runs them
 * (`tests/envspaces.mjs`):
 *   1. `readDynamics(words)`: J's words → what must be in the world (kinds, how many, the biome, a village, a cave).
 *   2. `generateEnv(dynamics, seed)`: looks over the seed for a spot that already matches (the nearest desert village
 *      for villagers, the biome named), cuts a place there, then MAKES SURE of every dynamic: the spider goes in the
 *      cave nearest to straight under the village (a cave is dug there when the seed has none close enough), the
 *      villagers stand round the well. Every result lists what it holds and where, so "guaranteed" can be checked.
 */
import { BIOMES, GROUP, SEA, biomeAt, generatePlace, hash, heightAt, seedOf, type Biome, type GenPlace } from "../creatures/biomegen.ts";

/** Who can be asked for. Stand-ins walk in the view (villager, creeper); the rest are drawn as blocky figures. */
export const KINDS = ["spider", "villager", "creeper", "cow", "crab", "shark", "kraken", "mammoth", "orangutan"] as const;
export type MobKind = (typeof KINDS)[number];
/** Where a kind lives when J does not say: the spider in a cave, swimmers in water, the rest on the ground. */
export const HOME: Record<MobKind, "cave" | "ground" | "water" | "shore"> = { spider: "cave", villager: "ground", creeper: "ground", cow: "ground", crab: "shore", shark: "water", kraken: "water", mammoth: "ground", orangutan: "ground" };
/** How many "some" means for a kind. */
const SOME: Record<MobKind, number> = { spider: 1, villager: 4, creeper: 2, cow: 3, crab: 3, shark: 2, kraken: 1, mammoth: 2, orangutan: 2 };
/** The biome each kind is happiest in, when J names no biome (villagers: the desert village). */
const HABITAT: Partial<Record<MobKind, Biome>> = { mammoth: "steppe", orangutan: "jungle", shark: "ocean", kraken: "deep_ocean", crab: "beach", cow: "plains" };

export type Dynamic = { kind: MobKind; count: number; where: "cave" | "ground" | "water" | "shore" };
export type Dynamics = { mobs: Dynamic[]; biome: Biome | null; village: boolean; cave: boolean; words: string };

const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, couple: 2, few: 3, some: -1, several: 4, many: 6, lots: 6 };
const BIOME_WORDS: [RegExp, Biome][] = [
  [/\bdeep (ocean|sea)\b/, "deep_ocean"], [/\b(warm (ocean|sea)|reef|coral)\b/, "warm_ocean"], [/\b(ocean|sea)\b/, "ocean"],
  [/\bbirch\b/, "birch_forest"], [/\b(forest|woods)\b/, "forest"], [/\bjungle\b/, "jungle"], [/\bdesert\b/, "desert"],
  [/\bsavann?ah?\b/, "savanna"], [/\btaiga\b/, "taiga"], [/\b(snowy|snow|tundra)\b/, "snowy"], [/\bswamp\b/, "swamp"],
  [/\bsteppe\b/, "steppe"], [/\b(mountains?|hills?)\b/, "mountains"], [/\bbeach\b/, "beach"], [/\bplains?\b/, "plains"], [/\briver\b/, "river"],
];

/** J's words → the dynamics. "a spider and some villagers" → a spider in a cave, four villagers, a village. */
export function readDynamics(words: string): Dynamics {
  const t = ` ${words.toLowerCase().replace(/[^a-z0-9 ]+/g, " ")} `.replace(/\s+/g, " ");
  const mobs: Dynamic[] = [];
  for (const kind of KINDS) {
    const re = new RegExp(`(?:\\b(\\d+|${Object.keys(NUM).join("|")})\\s+(?:\\w+\\s+)?)?\\b${kind}(?:e?s)?\\b`, "g");
    let count = 0, hit = false, m: RegExpExecArray | null;
    while ((m = re.exec(t))) {
      hit = true;
      const n = m[1] ? (/^\d+$/.test(m[1]) ? Number(m[1]) : NUM[m[1]]!) : /s\b/.test(m[0]) ? -1 : 1;
      count += n < 0 ? SOME[kind] : n;
    }
    if (kind === "villager" && !hit && /\bvillages?\b/.test(t)) { hit = true; count = SOME.villager; }
    if (hit) mobs.push({ kind, count: Math.max(1, Math.min(12, count)), where: HOME[kind] });
  }
  const village = /\bvillages?\b/.test(t) || mobs.some((m) => m.kind === "villager");
  const cave = /\bcaves?\b/.test(t) || mobs.some((m) => m.where === "cave");
  let biome: Biome | null = null;
  for (const [re, b] of BIOME_WORDS) if (re.test(t)) { biome = b; break; }
  return { mobs, biome, village, cave, words };
}

export type Held = { kind: MobKind; count: number; at: { x: number; y: number; z: number }[]; where: string };
export type Env = {
  seed: number; place: GenPlace; biome: string;
  /** Sandbox coordinates (x, z from the place's middle; y 0 is sea level). */
  village: { x: number; y: number; z: number } | null;
  cave: { x: number; y: number; z: number; under: number; aside: number; dug: boolean } | null;
  holds: Held[];
  /** Blocky figures to draw (every asked kind that is not a walking stand-in). */
  figures: { kind: MobKind; x: number; y: number; z: number }[];
  /** How the site was found, in a line. */
  found: string;
};

const SIZE = 96;

/** The desert village the seed already has nearest to (0, 0), the same rule `biomegen.ts` builds them by. */
export function nearestVillage(seed: number, rings = 10): { x: number; z: number } | null {
  const R = 192;
  let best: { x: number; z: number; d: number } | null = null;
  for (let rz = -rings; rz <= rings; rz++) for (let rx = -rings; rx <= rings; rx++) {
    const sx = rx * R + 40 + Math.floor(hash(seed, rx, rz, 20) * (R - 80)), sz = rz * R + 40 + Math.floor(hash(seed, rx, rz, 21) * (R - 80));
    if (biomeAt(seed, sx, sz) !== "desert") continue;
    const d = Math.hypot(sx, sz);
    if (!best || d < best.d) best = { x: sx, z: sz, d };
  }
  return best;
}

/** The nearest spot of a biome (its group) to (0, 0), looked for on a spiral 24 blocks apart, with room round it. */
export function nearestBiome(seed: number, biome: Biome, reach = 3000): { x: number; z: number } | null {
  const want = GROUP[biome], step = 24;
  for (let r = 0; r * step <= reach; r++) {
    for (let a = -r; a <= r; a++) for (const [x, z] of r === 0 ? [[0, 0]] : [[a, -r], [a, r], [-r, a], [r, a]]) {
      const wx = x! * step, wz = z! * step;
      if (GROUP[biomeAt(seed, wx, wz)] !== want) continue;
      /* room: the spots 20 blocks round are the same group too */
      if ([[20, 0], [-20, 0], [0, 20], [0, -20]].every(([dx, dz]) => GROUP[biomeAt(seed, wx + dx!, wz + dz!)] === want)) return { x: wx, z: wz };
    }
  }
  return null;
}

/**
 * The world for the dynamics. Tries the seed, then the next ones, until a site matches (a desert village for villagers,
 * the biome named); then makes sure of each dynamic in the place it cut.
 */
export function generateEnv(d: Dynamics, seedIn: string | number = 1): Env {
  let seed = seedOf(seedIn), site: { x: number; z: number } | null = null, found = "";
  const habitat = d.biome ?? (d.village ? "desert" : d.mobs.map((m) => HABITAT[m.kind]).find(Boolean) ?? null);
  for (let t = 0; t < 24 && !site; t++, seed = (seed + 1) | 0) {
    if (d.village) { site = nearestVillage(seed); if (site) found = `the desert village nearest the middle of seed ${seed}, at ${site.x}, ${site.z}`; }
    else if (habitat) { site = nearestBiome(seed, habitat); if (site) found = `the nearest ${habitat.replace("_", " ")} of seed ${seed}, at ${site.x}, ${site.z}`; }
    else { site = { x: 0, z: 0 }; found = `the middle of seed ${seed}`; }
    if (site) break;
  }
  if (!site) { site = { x: 0, z: 0 }; found = `the middle of seed ${seed} (no match within 24 seeds)`; }
  const g0 = Math.max(SEA + 1, heightAt(seed, site.x, site.z));
  const place = generatePlace(seed, site.x, site.z, SIZE, { id: `env_${seed}_${site.x}_${site.z}`, name: d.words.slice(0, 60) || "Environment", note: found, floor: d.cave ? g0 - 52 : undefined });
  const W = place.w, D = place.d, H = place.h, y0 = place.y0, half = Math.floor(W / 2), cells = place.cells, pal = place.palette;
  const at = (i: number, y: number, k: number) => (i < 0 || k < 0 || i >= W || k >= D || y < y0 || y >= y0 + H ? 0 : cells[((y - y0) * D + k) * W + i]!);
  const isAir = (i: number, y: number, k: number) => pal[at(i, y, k)] === "minecraft:air";
  const solid = (i: number, y: number, k: number) => { const n = pal[at(i, y, k)]!; return n !== "minecraft:air" && !/water|lava|leaves|grass$|fern|vine|flower|bush/.test(n); };
  const topOf = (i: number, k: number) => { for (let y = y0 + H - 1; y >= y0; y--) if (solid(i, y, k) && !/_log$/.test(pal[at(i, y, k)]!)) return y; return y0; };
  const ci = half, ck = half, top0 = topOf(ci, ck);
  const sb = (i: number, y: number, k: number) => ({ x: i - half + 0.5, y: y - SEA, z: k - half + 0.5 });

  /* ---------- the cave: the nearest chamber to straight under the middle; dug when none is close ---------- */
  let cave: Env["cave"] = null;
  if (d.cave) {
    let best: { i: number; y: number; k: number; s: number } | null = null;
    for (let k = ck - 30; k <= ck + 30; k++) for (let i = ci - 30; i <= ci + 30; i++) {
      if (i < 3 || k < 3 || i >= W - 3 || k >= D - 3) continue;
      const tp = topOf(i, k);
      for (let y = tp - 8; y > y0 + 1; y--) {
        if (!isAir(i, y, k) || !solid(i, y - 1, k) || !isAir(i, y + 1, k)) continue;
        /* a chamber, not a bubble: plenty of air round the spot */
        let room = 0;
        for (let dy = 0; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (isAir(i + dx, y + dy, k + dz)) room++;
        if (room < 45) continue;
        const s = Math.hypot((i - ci) * 1.8, (k - ck) * 1.8, top0 - y);
        if (!best || s < best.s) best = { i, y, k, s };
      }
    }
    let dug = false;
    if (!best || Math.hypot(best.i - ci, best.k - ck) > 14) {
      /* none close: dig one 18-22 under the well, lumpy like the seed's own, flat-floored */
      const cy = top0 - 20, air = pal.indexOf("minecraft:air");
      for (let dy = -4; dy <= 5; dy++) for (let dz = -11; dz <= 11; dz++) for (let dx = -13; dx <= 13; dx++) {
        const r = Math.hypot(dx / 13, dy / (dy < 0 ? 4 : 5), dz / 11) + (hash(seed, ci + dx, ck + dz, cy + dy) - 0.5) * 0.18;
        const i = ci + dx, y = cy + dy, k = ck + dz;
        if (r > 1 || i < 1 || k < 1 || i >= W - 1 || k >= D - 1 || y >= topOf(i, k) - 6) continue;
        cells[((y - y0) * D + k) * W + i] = air;
      }
      best = { i: ci, y: cy - 3, k: ck, s: 0 };
      while (best.y > y0 + 1 && isAir(best.i, best.y - 1, best.k)) best.y--;
      dug = true;
    }
    const p = sb(best.i, best.y, best.k);
    cave = { ...p, under: top0 - best.y + 1, aside: Math.round(Math.hypot(best.i - ci, best.k - ck)), dug };
  }

  /* ---------- the mobs ---------- */
  const holds: Held[] = [], figures: Env["figures"] = [], walkers: GenPlace["mobs"] = [];
  const village = d.village ? sb(ci, top0 + 1, ck) : null;
  const dryNear = (i0: number, k0: number, n: number, r0: number, want: "ground" | "water" | "shore") => {
    const out: { i: number; k: number }[] = [];
    for (let s = 0; s < 400 && out.length < n; s++) {
      const a = s * 2.399 + hash(seed, s, n, 7) * 0.5, r = r0 + (s % 7) * 1.7 + Math.floor(s / 7) * 0.8;
      const i = Math.round(i0 + Math.cos(a) * r), k = Math.round(k0 + Math.sin(a) * r);
      if (i < 4 || k < 4 || i >= W - 4 || k >= D - 4) continue;
      const tp = topOf(i, k), wet = pal[at(i, tp + 1, k)] === "minecraft:water";
      if ((want === "water") !== wet && want !== "shore") continue;
      if (want === "shore" && wet && tp < SEA - 2) continue;
      if (want !== "water" && !isAir(i, tp + 1, k)) continue;
      if (out.some((o) => Math.hypot(o.i - i, o.k - k) < 2)) continue;
      out.push({ i, k });
    }
    return out;
  };
  for (const m of d.mobs) {
    const atList: Held["at"] = [];
    let where = "";
    if (m.where === "cave" && cave) {
      const ci2 = Math.floor(cave.x) + half, ck2 = Math.floor(cave.z) + half, fy = cave.y + SEA;
      for (let n = 0; n < m.count; n++) {
        /* the first on the spot; the others a few blocks round it on the same chamber's floor */
        const a = n * 2.1, i = ci2 + (n ? Math.round(Math.cos(a) * 3) : 0), k = ck2 + (n ? Math.round(Math.sin(a) * 3) : 0);
        if (!isAir(i, fy, k)) { atList.push(sb(ci2, fy, ck2)); continue; }
        let y = fy;
        while (y > y0 + 1 && isAir(i, y - 1, k)) y--;
        atList.push(sb(i, y, k));
      }
      where = `in a cave ${cave.under} blocks under ${village ? "the village well" : "the middle"}${cave.aside ? `, ${cave.aside} aside` : ", straight under it"}${cave.dug ? " (dug: the seed had none close)" : ""}`;
    } else {
      const want = m.where === "cave" ? "ground" : m.where;
      const spots = dryNear(ci, ck, m.count, m.kind === "villager" ? 6 : 10, want);
      for (const s of spots) { const tp = topOf(s.i, s.k); atList.push(sb(s.i, want === "water" ? Math.max(tp + 1, SEA - 2) : tp + 1, s.k)); }
      where = m.kind === "villager" && village ? "round the village well" : want === "water" ? "in the water" : "on the ground round the middle";
    }
    holds.push({ kind: m.kind, count: atList.length, at: atList, where });
    for (const p of atList) {
      if (m.kind === "villager" || m.kind === "creeper") walkers.push({ kind: m.kind, x: p.x, z: p.z, biome: place.biome });
      else figures.push({ kind: m.kind, ...p });
    }
  }
  /* the place keeps only what was asked for (the seed's own spiders would stand on the ground over the cave) */
  place.mobs = walkers;
  return { seed, place, biome: place.biome, village, cave, holds, figures, found };
}

/** Every asked dynamic is there, in the count asked. */
export function allHeld(d: Dynamics, e: Env): boolean {
  return d.mobs.every((m) => (e.holds.find((h) => h.kind === m.kind)?.count ?? 0) >= m.count) && (!d.cave || !!e.cave) && (!d.village || !!e.village);
}

export { BIOMES };
