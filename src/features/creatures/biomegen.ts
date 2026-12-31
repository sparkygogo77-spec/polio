/**
 * 🌳 BIOMES (J, 2 Dec: "real generated biomes … jungle trees every type of biome but ofcourse group in a bunch of the
 * same ones … desert jungle biomes etc sand villages all of it"): a seeded, Minecraft-like world, one family per biome
 * group. Climate noise (temperature, humidity, continents, mountains) picks the biome; the height is one smooth field so
 * borders blend; ground has dirt/sand layers over stone; sea level is y 62 (sandbox y 0); oceans have sand/gravel floors,
 * kelp and seagrass, warm reefs and shipwrecks; Minecraft-shaped trees per biome; desert villages; big caves under hills.
 * Its output is a `PlaceFile` like the real places, so the sandbox draws both the same way. Import-free (node tests).
 */
import type { AtlasSpot, PlaceFile } from "./place";

export const SEA = 62;
export type Biome = "plains" | "forest" | "birch_forest" | "jungle" | "desert" | "savanna" | "taiga" | "snowy" | "swamp" | "steppe" | "mountains" | "beach" | "ocean" | "deep_ocean" | "warm_ocean" | "river";
export const BIOMES: Biome[] = ["plains", "forest", "birch_forest", "jungle", "desert", "savanna", "taiga", "snowy", "swamp", "steppe", "mountains", "beach", "ocean", "deep_ocean", "warm_ocean", "river"];
/** The group each biome is shown under (one family each). */
export const GROUP: Record<Biome, string> = { plains: "plains", forest: "forest", birch_forest: "forest", jungle: "jungle", desert: "desert", savanna: "savanna", taiga: "taiga", snowy: "taiga", swamp: "swamp", steppe: "steppe", mountains: "mountains", beach: "beach", ocean: "ocean", deep_ocean: "ocean", warm_ocean: "reef", river: "ocean" };
export const BIOME_COLOUR: Record<Biome, string> = { plains: "#8db360", forest: "#2f7a32", birch_forest: "#5a9a50", jungle: "#3f8a10", desert: "#f0c060", savanna: "#bdb25f", taiga: "#2b6659", snowy: "#e8f0f4", swamp: "#4a6a3a", steppe: "#a8a070", mountains: "#8a8a8a", beach: "#f2e09a", ocean: "#2050b0", deep_ocean: "#103080", warm_ocean: "#20a0c0", river: "#3a70e0" };
/** Who lives where: J's creatures first, then simple vanilla stand-ins (so relations show: creeper vs player, villagers flee). */
export const MOBS: Record<string, string[]> = {
  plains: ["cow", "creeper", "villager"], forest: ["cow", "creeper", "spider"], jungle: ["orangutan", "creeper"], desert: ["villager", "creeper"],
  savanna: ["mammoth", "cow"], taiga: ["mammoth", "creeper"], swamp: ["creeper", "spider"], steppe: ["mammoth", "cow"], mountains: ["spider", "creeper"],
  beach: ["crab"], ocean: ["shark", "kraken"], reef: ["crab", "shark"], cave: ["spider"], village: ["villager", "creeper"], shipwreck: ["crab", "shark"],
};

/**
 * 🦖 DUP_BOSS_GUARD (J, 20 Dec: "no reason i should have mini godzilla models here and others at a time my fps is killing
 * me"): boss/hero species are heavy rigs; one at a time per scene unless forced. Ambient mobs (cows, pigs, villagers,
 * zombies…) are not capped here.
 */
export const BOSS_KINDS: readonly string[] = ["godzilla", "doom", "titanoboa", "leviathan", "tyrant", "mammoth", "kraken", "monarch", "kong", "wither", "ender_dragon", "warden"];
/** Max bosses alive in one scene at once (all boss species together). */
export const BOSS_CAP = 1;
export function isBossKind(kind: string): boolean {
  const k = kind.toLowerCase();
  return BOSS_KINDS.some((b) => k === b || k.startsWith(`${b}_`) || k.endsWith(`_${b}`) || k.includes(`_${b}_`) || k.startsWith(`mini_${b}`) || k.startsWith(`mini${b}`));
}
/** May one more `kind` spawn next to these already active kinds? Bosses: no while any boss is up (or `force`). Others: yes. */
export function canSpawnActor(kind: string, active: Iterable<string | { kind: string }>, opt: { force?: boolean; cap?: number } = {}): boolean {
  if (opt.force || !isBossKind(kind)) return true;
  let bosses = 0;
  for (const a of active) if (isBossKind(typeof a === "string" ? a : a.kind)) bosses++;
  return bosses < (opt.cap ?? BOSS_CAP);
}
/**
 * 🌑 CHARACTER SHADOW (J, 20 Dec: "missing my character shadow here, only my doom gauntlets have them"): every visible
 * mesh under a character casts a shadow, like the gauntlets. Duck-typed (no three import) so node tests run it; skips
 * lines/points/sprites, hidden parts, fully see-through parts and anything tagged `userData.noShadow`. Returns how many it set.
 */
export function castCharacterShadows(root: unknown): number {
  type O = { isMesh?: boolean; isSkinnedMesh?: boolean; isInstancedMesh?: boolean; visible?: boolean; castShadow?: boolean; userData?: Record<string, unknown>; material?: unknown; traverse?: (f: (o: O) => void) => void; children?: O[] };
  const r = root as O | null;
  if (!r) return 0;
  let n = 0;
  const see = (m: unknown) => { const x = m as { opacity?: number; transparent?: boolean; visible?: boolean } | null; return !!x && x.visible !== false && !(x.transparent && (x.opacity ?? 1) <= 0.05); };
  const one = (o: O) => {
    if (!(o.isMesh || o.isSkinnedMesh) || o.isInstancedMesh || o.visible === false || o.userData?.noShadow) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!mats.some(see)) return;
    if (!o.castShadow) { o.castShadow = true; n++; }
  };
  if (typeof r.traverse === "function") r.traverse(one);
  else { const walk = (o: O) => { one(o); for (const c of o.children ?? []) walk(c); }; walk(r); }
  return n;
}

/* ---------- noise ---------- */
export function hash(seed: number, x: number, z: number, k = 0): number {
  let h = (seed | 0) ^ Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(k | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function seedOf(s: string | number): number {
  if (typeof s === "number") return s | 0;
  const t = s.trim();
  if (/^-?\d+$/.test(t)) return Number(BigInt.asIntN(32, BigInt(t)));
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (Math.imul(31, h) + t.charCodeAt(i)) | 0;
  return h;
}
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
function grad2(seed: number, ix: number, iz: number, dx: number, dz: number) { const a = hash(seed, ix, iz) * Math.PI * 2; return Math.cos(a) * dx + Math.sin(a) * dz; }
/** Perlin noise, about −0.7…0.7. */
export function perlin(seed: number, x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fade(fx), v = fade(fz);
  const a = grad2(seed, ix, iz, fx, fz), b = grad2(seed, ix + 1, iz, fx - 1, fz), c = grad2(seed, ix, iz + 1, fx, fz - 1), d = grad2(seed, ix + 1, iz + 1, fx - 1, fz - 1);
  return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
}
export function fbm(seed: number, x: number, z: number, scale: number, oct = 3): number {
  let s = 0, amp = 1, f = 1 / scale, norm = 0;
  for (let o = 0; o < oct; o++) { s += perlin(seed + o * 1013, x * f, z * f) * amp; norm += amp; amp *= 0.5; f *= 2; }
  return (s / norm) * 1.6;
}
/** 3D value noise for caves (smooth, 0…1). */
export function noise3(seed: number, x: number, y: number, z: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = fade(x - ix), fy = fade(y - iy), fz = fade(z - iz);
  const h = (a: number, b: number, c: number) => hash(seed + c * 7919, a, b, c);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(ix, iy, iz), h(ix + 1, iy, iz), fx), l(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), fx), fy),
    l(l(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), fx), l(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), fx), fy), fz);
}

/* ---------- climate → biome, height ---------- */
export type Climate = { t: number; h: number; c: number; m: number; r: number };
export function climate(seed: number, x: number, z: number): Climate {
  return {
    t: fbm(seed + 11, x, z, 260, 2),
    h: fbm(seed + 23, x, z, 210, 2),
    c: fbm(seed + 37, x, z, 340, 3) + 0.12,
    m: fbm(seed + 53, x, z, 150, 2),
    r: Math.abs(fbm(seed + 71, x, z, 220, 2)),
  };
}
export function biomeOf(k: Climate): Biome {
  if (k.c < -0.3) return k.t > 0.3 ? "warm_ocean" : k.c < -0.55 ? "deep_ocean" : "ocean";
  if (k.c < -0.22) return k.t < -0.45 ? "snowy" : "beach";
  if (k.r < 0.016 && k.c < 0.45) return "river";
  if (k.m > 0.42 && k.c > 0.05) return "mountains";
  if (k.t < -0.32) return k.h < -0.12 ? "steppe" : k.t < -0.55 ? "snowy" : "taiga";
  if (k.t < 0.22) return k.h < -0.3 ? "plains" : k.h < 0.05 ? "forest" : k.h < 0.3 ? "birch_forest" : "swamp";
  if (k.t < 0.48) return k.h < 0 ? "savanna" : "plains";
  return k.h < 0.12 ? "desert" : "jungle";
}
export function biomeAt(seed: number, x: number, z: number): Biome { return biomeOf(climate(seed, x, z)); }
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The ground's top block (Minecraft y) at a column: one smooth field over every biome, so borders blend. */
export function heightAt(seed: number, x: number, z: number, k = climate(seed, x, z)): number {
  const detail = fbm(seed + 97, x, z, 40, 3);
  /* continents: deep sea floor → shore → inland */
  let h = k.c < -0.22 ? SEA - 3 - smooth(-0.22, -0.7, k.c) * 26 : SEA + 1 + smooth(-0.22, 0.4, k.c) * 10;
  h += detail * (k.c < -0.22 ? 3 : 4 + smooth(0.1, 0.5, k.m) * 6);
  /* mountains rise where m is high, far inland */
  h += smooth(0.25, 0.75, k.m) * smooth(-0.05, 0.25, k.c) * 52;
  /* rivers cut down to the water; swamps sit at the sea's edge */
  h = h - smooth(0.06, 0.0, k.r) * smooth(0.45, 0.3, k.c) * Math.max(0, h - (SEA - 3));
  const swampy = smooth(0.2, 0.32, k.h) * smooth(-0.32, -0.2, k.t) * smooth(0.22, 0.1, k.t);
  h = h + (SEA - 0.3 + detail * 1.5 - h) * swampy;
  const desert = smooth(0.42, 0.55, k.t) * smooth(0.18, 0.05, k.h);
  h = h + (SEA + 4 + detail * 2.5 - h) * desert * 0.6;
  return Math.round(h);
}

/* ---------- a world window ---------- */
export type GenPlace = PlaceFile & { cells: Uint16Array; biomes: Biome[]; mobs: { kind: string; x: number; z: number; biome: string }[]; features: string[] };

export class Grid {
  pal: string[] = ["minecraft:air"]; ix = new Map<string, number>([["minecraft:air", 0]]);
  cells: Uint16Array;
  readonly w: number; readonly d: number; readonly h: number; readonly y0: number;
  constructor(w: number, d: number, h: number, y0: number) { this.w = w; this.d = d; this.h = h; this.y0 = y0; this.cells = new Uint16Array(w * d * h); }
  id(name: string) { const n = name.includes(":") ? name : `minecraft:${name}`; let p = this.ix.get(n); if (p === undefined) { p = this.pal.length; this.pal.push(n); this.ix.set(n, p); } return p; }
  /** Minecraft y; outside the window does nothing. Integer-coerced so float offsets never silently miss Uint16Array. */
  set(i: number, y: number, k: number, name: string) { const ii = Math.floor(i), kk = Math.floor(k), j = Math.floor(y) - this.y0; if (!Number.isFinite(i) || !Number.isFinite(y) || !Number.isFinite(k) || ii < 0 || kk < 0 || j < 0 || ii >= this.w || kk >= this.d || j >= this.h) return; this.cells[(j * this.d + kk) * this.w + ii] = this.id(name); }
  get(i: number, y: number, k: number): string { const ii = Math.floor(i), kk = Math.floor(k), j = Math.floor(y) - this.y0; if (!Number.isFinite(i) || !Number.isFinite(y) || !Number.isFinite(k) || ii < 0 || kk < 0 || j < 0 || ii >= this.w || kk >= this.d || j >= this.h) return "minecraft:air"; return this.pal[this.cells[(j * this.d + kk) * this.w + ii]!]!; }
  isAir(i: number, y: number, k: number) { return this.get(i, y, k) === "minecraft:air"; }
}

const TOP: Partial<Record<Biome, [string, string]>> = { desert: ["sand", "sandstone"], beach: ["sand", "sand"], ocean: ["sand", "sand"], deep_ocean: ["gravel", "gravel"], warm_ocean: ["sand", "sand"], river: ["gravel", "dirt"], snowy: ["snow_block", "dirt"], taiga: ["podzol", "dirt"], swamp: ["mud", "dirt"], mountains: ["stone", "stone"], steppe: ["coarse_dirt", "dirt"] };

/**
 * One window of the seeded world: `size` blocks across round (x, z). `depth` blocks of ground under the lowest ground
 * (J: "6-7 blocks of depth"); `floor` (a Minecraft y) digs deeper, for a cave place.
 */
export function generatePlace(seedIn: string | number, x: number, z: number, size = 96, opt: { depth?: number; floor?: number; id?: string; name?: string; note?: string; /** 🌋 GODWALK: the land laid out by hand: each column's biome and height (Minecraft y). */ at?: (i: number, k: number) => { b: Biome; h: number }; /** 🌋 What is built on it, before its mobs. */ dress?: (G: Grid, ground: (i: number, k: number) => number) => void } = {}): GenPlace {
  const seed = seedOf(seedIn), depth = opt.depth ?? 8;
  const W = size, D = size, x0 = Math.round(x - W / 2), z0 = Math.round(z - D / 2);
  const bio: Biome[] = new Array(W * D), gh = new Int16Array(W * D);
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) {
    const own = opt.at?.(i, k), cl = own ? null : climate(seed, x0 + i, z0 + k), b = own?.b ?? biomeOf(cl!), g = own ? Math.round(own.h) : heightAt(seed, x0 + i, z0 + k, cl!);
    bio[k * W + i] = b; gh[k * W + i] = g;
    lo = Math.min(lo, g); hi = Math.max(hi, g);
  }
  const y0 = Math.min(opt.floor ?? Infinity, lo - depth + 1), y1 = Math.max(hi, SEA) + 22;
  const G = new Grid(W, D, y1 - y0 + 1, y0);
  const features: string[] = [];
  /* ground, water, caves */
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) {
    const b = bio[k * W + i]!, g = gh[k * W + i]!, wx = x0 + i, wz = z0 + k;
    const [top, sub] = TOP[b] ?? ["grass_block", "dirt"];
    const underwater = g < SEA;
    for (let y = y0; y <= g; y++) {
      const dd = g - y;
      let n = dd === 0 ? (underwater && top === "grass_block" ? "dirt" : underwater && top === "snow_block" ? "gravel" : top) : dd < 4 ? sub : y < 0 ? "deepslate" : "stone";
      if (b === "mountains" && dd === 0 && g > SEA + 38) n = "snow_block";
      if (b === "mountains" && dd > 0 && dd < 4) n = "stone";
      if (dd >= 4 && hash(seed, wx, wz, y) < 0.012) n = y < 20 ? "iron_ore" : "coal_ore";
      G.set(i, y, k, n);
    }
    for (let y = g + 1; y <= SEA; y++) G.set(i, y, k, b === "snowy" && y === SEA && !/ocean/.test(b) ? "ice" : "water");
    /* big caves only (J 03:38: "a realistic cave scenario, bigger caves only"): wide chambers well under the ground */
    if (!opt.at) for (let y = y0 + 1; y <= g - 7; y++) {
      const n = noise3(seed + 401, wx / 22, y / 12, wz / 22);
      if (n > 0.66 || (n > 0.6 && noise3(seed + 409, wx / 9, y / 9, wz / 9) > 0.55)) G.set(i, y, k, y < y0 + 3 && y < -40 ? "lava" : "air");
    }
  }
  /* plants, trees, reefs: a jittered grid of candidates, one per cell */
  const tree = (i: number, k: number, b: Biome, r: () => number) => {
    const g = gh[k * W + i]!;
    if (g < SEA || !G.get(i, g, k).match(/grass_block|podzol|dirt|mud|coarse/)) return false;
    const y = g + 1;
    const leafBlob = (cx: number, cy: number, cz: number, rad: number, leaf: string, flat = false) => {
      for (let dy = -rad; dy <= rad; dy++) for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
        const dist = Math.hypot(dx, flat ? dy * 2.2 : dy * 1.2, dz);
        if (dist <= rad + 0.25 - (r() < 0.12 ? 0.6 : 0) && G.isAir(cx + dx, cy + dy, cz + dz)) G.set(cx + dx, cy + dy, cz + dz, leaf);
      }
    };
    const trunk = (cx: number, cz: number, n: number, log: string) => { for (let t = 0; t < n; t++) G.set(cx, y + t, cz, log); };
    if (b === "jungle") {
      const tall = r() < 0.4, n = tall ? 12 + Math.floor(r() * 8) : 5 + Math.floor(r() * 3);
      if (tall) { for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) trunk(i + a!, k + c!, n, "jungle_log"); leafBlob(i, y + n, k, 4, "jungle_leaves", true); leafBlob(i + 1, y + n - 4, k + 1, 2, "jungle_leaves", true); }
      else { trunk(i, k, n, "jungle_log"); leafBlob(i, y + n - 1, k, 2, "jungle_leaves"); }
      /* vines down the leaves' sides */
      for (let v = 0; v < 10; v++) { const vx = i + Math.round((r() - 0.5) * 9), vz = k + Math.round((r() - 0.5) * 9); let vy = y + n - 1; while (vy > y && !G.isAir(vx, vy, vz)) vy--; for (let s = 0; s < 4 + r() * 6 && G.isAir(vx, vy - s, vz); s++) G.set(vx, vy - s, vz, "vine"); }
      return true;
    }
    if (b === "taiga" || b === "snowy") { const n = 6 + Math.floor(r() * 5); trunk(i, k, n, "spruce_log"); for (let t = 2; t <= n; t++) { const rad = Math.max(0, Math.round(((n - t) / n) * 3.2)) + (t % 2); for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) if (Math.abs(dx) + Math.abs(dz) <= rad + 0.5 && G.isAir(i + dx, y + t, k + dz)) G.set(i + dx, y + t, k + dz, "spruce_leaves"); } G.set(i, y + n, k, "spruce_leaves"); return true; }
    if (b === "savanna") { const n = 5 + Math.floor(r() * 3), dx = r() < 0.5 ? 1 : -1; for (let t = 0; t < n; t++) G.set(i + (t > 2 ? dx * (t - 2) : 0), y + t, k, "acacia_log"); const cx = i + dx * (n - 3); for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) if (Math.abs(a) + Math.abs(c) < 5) G.set(cx + a, y + n, k + c, "acacia_leaves"); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) G.set(cx + a, y + n + 1, k + c, "acacia_leaves"); return true; }
    const birch = b === "birch_forest" && r() < 0.8;
    const n = birch ? 5 + Math.floor(r() * 3) : 4 + Math.floor(r() * 3);
    trunk(i, k, n, birch ? "birch_log" : "oak_log");
    leafBlob(i, y + n - 1, k, 2, birch ? "birch_leaves" : "oak_leaves");
    G.set(i, y + n + 1, k, birch ? "birch_leaves" : "oak_leaves");
    if (b === "swamp") for (let v = 0; v < 6; v++) { const vx = i + Math.round((r() - 0.5) * 5), vz = k + Math.round((r() - 0.5) * 5); for (let s = 0; s < 3; s++) if (G.isAir(vx, y + n - 3 - s, vz)) G.set(vx, y + n - 3 - s, vz, "vine"); }
    return true;
  };
  /* trees per 4×4 cell (world space, so a tree is the same in any window that holds it), how many by biome */
  const DENSITY: Partial<Record<Biome, number>> = { forest: 0.42, birch_forest: 0.42, jungle: 0.62, taiga: 0.42, snowy: 0.1, savanna: 0.05, plains: 0.018, swamp: 0.16, steppe: 0.004, river: 0.02, mountains: 0.025 };
  let trees = 0;
  for (let ck = Math.floor(z0 / 4); ck * 4 < z0 + D; ck++) for (let ci = Math.floor(x0 / 4); ci * 4 < x0 + W; ci++) {
    const wx = ci * 4 + Math.floor(hash(seed, ci, ck, 1) * 4), wz = ck * 4 + Math.floor(hash(seed, ci, ck, 2) * 4);
    const i = wx - x0, k = wz - z0;
    if (i < 0 || k < 0 || i >= W || k >= D) continue;
    const b = bio[k * W + i]!;
    if (hash(seed, ci, ck, 3) >= (DENSITY[b] ?? 0)) continue;
    let s = hash(seed, ci, ck, 4);
    const r = () => (s = hash(seed, ci, ck, Math.floor(s * 1e9)));
    if (tree(i, k, b, r)) trees++;
  }
  /* ground cover, cactus, kelp, coral */
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) {
    const b = bio[k * W + i]!, g = gh[k * W + i]!, wx = x0 + i, wz = z0 + k, q = hash(seed, wx, wz, 9);
    if (!G.isAir(i, g + 1, k) && G.get(i, g + 1, k) !== "minecraft:water") continue;
    const top = G.get(i, g, k);
    if (g >= SEA) {
      if (b === "desert") { if (q < 0.006 && G.isAir(i + 1, g + 1, k) && G.isAir(i - 1, g + 1, k)) { const n = 1 + Math.floor(hash(seed, wx, wz, 10) * 3); for (let t = 1; t <= n; t++) G.set(i, g + t, k, "cactus"); } else if (q < 0.014) G.set(i, g + 1, k, "dead_bush"); }
      else if (top === "minecraft:grass_block" || top === "minecraft:podzol" || top === "minecraft:coarse_dirt") {
        const dense = b === "jungle" ? 0.35 : b === "plains" || b === "savanna" || b === "steppe" ? 0.28 : b === "forest" || b === "birch_forest" ? 0.15 : 0.08;
        if (q < dense) G.set(i, g + 1, k, b === "savanna" || b === "steppe" ? (q < 0.05 ? "tall_grass" : "short_grass") : b === "jungle" && q < 0.08 ? "fern" : q < 0.02 ? (hash(seed, wx, wz, 11) < 0.5 ? "poppy" : "dandelion") : "short_grass");
      } else if (top === "minecraft:snow_block" && q < 0.02) G.set(i, g + 1, k, "snow");
    } else {
      const deepW = SEA - g;
      if (b === "warm_ocean") { if (q < 0.18) G.set(i, g, k, ["brain_coral_block", "tube_coral_block", "fire_coral_block", "horn_coral_block", "bubble_coral_block"][Math.floor(hash(seed, wx, wz, 12) * 5)]!); if (q < 0.1 && deepW > 1) G.set(i, g + 1, k, ["tube_coral", "brain_coral_fan", "fire_coral", "horn_coral", "sea_pickle"][Math.floor(hash(seed, wx, wz, 13) * 5)]!); else if (q < 0.25) G.set(i, g + 1, k, "seagrass"); }
      else if (b === "swamp" && g === SEA - 1 && q < 0.08) G.set(i, SEA + 1, k, "lily_pad");
      else if (q < 0.05 && deepW > 3) { const n = Math.min(deepW - 1, 3 + Math.floor(hash(seed, wx, wz, 14) * 9)); for (let t = 1; t <= n; t++) G.set(i, g + t, k, t === n ? "kelp" : "kelp_plant"); }
      else if (q < 0.2) G.set(i, g + 1, k, "seagrass");
    }
  }
  /* structures: desert villages and shipwrecks, one chance per 192-block region, the same in every window */
  const R = 192;
  opt.dress?.(G, (i, k) => (i >= 0 && k >= 0 && i < W && k < D ? gh[k * W + i]! : SEA + 1));
  if (!opt.at) for (let rz = Math.floor((z0 - 40) / R); rz <= Math.floor((z0 + D + 40) / R); rz++) for (let rx = Math.floor((x0 - 40) / R); rx <= Math.floor((x0 + W + 40) / R); rx++) {
    const sx = rx * R + 40 + Math.floor(hash(seed, rx, rz, 20) * (R - 80)), sz = rz * R + 40 + Math.floor(hash(seed, rx, rz, 21) * (R - 80));
    const b = biomeAt(seed, sx, sz);
    if (b === "desert") { if (village(G, seed, sx - x0, sz - z0, (i, k) => (i >= 0 && k >= 0 && i < W && k < D ? gh[k * W + i]! : heightAt(seed, x0 + i, z0 + k)), rx, rz)) features.push(`village@${sx},${sz}`); }
    else if ((b === "ocean" || b === "warm_ocean") && hash(seed, rx, rz, 22) < 0.8) { if (shipwreck(G, seed, sx - x0, sz - z0, heightAt(seed, sx, sz), rx, rz)) features.push(`shipwreck@${sx},${sz}`); }
  }
  if (trees) features.push(`trees:${trees}`);
  /* mobs: a few per biome present, on dry ground or in water as they need */
  const mobs: GenPlace["mobs"] = [];
  const seen = new Map<string, number>();
  for (let n = 0; n < 400 && mobs.length < 24; n++) {
    const i = Math.floor(hash(seed, x0, z0, 100 + n) * W), k = Math.floor(hash(seed, z0, x0, 300 + n) * D);
    const b = bio[k * W + i]!, grp = GROUP[b], list = MOBS[grp] ?? [];
    const kind = list[n % Math.max(1, list.length)];
    if (!kind) continue;
    const wet = gh[k * W + i]! < SEA, swimmer = kind === "shark" || kind === "kraken";
    if (wet !== swimmer && kind !== "crab") continue;
    const key = `${grp}:${kind}`;
    if ((seen.get(key) ?? 0) >= (kind === "creeper" ? 1 : 2)) continue;
    if (!canSpawnActor(kind, mobs)) continue; /* 🦖 DUP_BOSS_GUARD: one boss per generated place */
    seen.set(key, (seen.get(key) ?? 0) + 1);
    mobs.push({ kind, x: i - Math.floor(W / 2) + 0.5, z: k - Math.floor(D / 2) + 0.5, biome: grp });
  }
  const id = opt.id ?? `seed_${seed}_${x0}_${z0}_${size}`;
  return {
    v: 1, id, name: opt.name ?? id, biome: GROUP[bio[Math.floor(D / 2) * W + Math.floor(W / 2)]!], note: opt.note ?? "", x: x0, z: z0, w: W, d: D, y0, h: G.h, sea: SEA,
    solid: 0, palette: G.pal, data: "", cells: G.cells, biomes: bio, mobs, features,
  };
}

export function village(G: Grid, seed: number, ci: number, ck: number, ground: (i: number, k: number) => number, rx: number, rz: number): boolean {
  const base = Math.max(SEA + 1, ground(ci, ck));
  const inWin = (i: number, k: number, pad: number) => i > -pad && k > -pad && i < G.w + pad && k < G.d + pad;
  if (!inWin(ci, ck, 40)) return false;
  const flat = (i0: number, k0: number, w: number, d: number, y: number, floor: string) => {
    for (let k = k0; k < k0 + d; k++) for (let i = i0; i < i0 + w; i++) { for (let yy = y - 4; yy < y; yy++) G.set(i, yy, k, "sandstone"); G.set(i, y, k, floor); for (let yy = y + 1; yy < y + 8; yy++) if (!/log|leaves/.test(G.get(i, yy, k))) G.set(i, yy, k, "air"); }
  };
  /* the well and the bell in the middle */
  flat(ci - 3, ck - 3, 7, 7, base, "smooth_sandstone");
  for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) { const edge = Math.abs(a) === 2 || Math.abs(c) === 2; G.set(ci + a, base + 1, ck + c, edge ? "cut_sandstone" : "water"); if (!edge) G.set(ci + a, base, ck + c, "water"); }
  for (const [a, c] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { G.set(ci + a!, base + 2, ck + c!, "sandstone_wall"); G.set(ci + a!, base + 3, ck + c!, "sandstone_wall"); }
  for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) G.set(ci + a, base + 4, ck + c, "smooth_sandstone_slab");
  G.set(ci + 3, base + 1, ck, "bell");
  /* houses round it, joined by paths */
  const n = 5 + Math.floor(hash(seed, rx, rz, 30) * 3);
  for (let h = 0; h < n; h++) {
    const ang = (h / n) * Math.PI * 2 + hash(seed, rx, rz, 31) * 6, dist = 14 + hash(seed, rx, rz, 40 + h) * 10;
    const hx = Math.round(ci + Math.cos(ang) * dist), hz = Math.round(ck + Math.sin(ang) * dist);
    const w = 5 + 2 * Math.floor(hash(seed, rx, rz, 50 + h) * 2), d = 5, y = Math.max(SEA + 1, ground(hx, hz));
    /* path */
    const steps = Math.ceil(dist);
    for (let s = 3; s < steps - 2; s++) { const px = Math.round(ci + Math.cos(ang) * s), pz = Math.round(ck + Math.sin(ang) * s), py = Math.max(SEA + 1, ground(px, pz)); for (const o of [0, 1]) { G.set(px + o, py, pz, "dirt_path"); for (let yy = py + 1; yy < py + 4; yy++) if (!/log|leaves|cut_|smooth_/.test(G.get(px + o, yy, pz))) G.set(px + o, yy, pz, "air"); } }
    const i0 = hx - (w >> 1), k0 = hz - (d >> 1);
    flat(i0 - 1, k0 - 1, w + 2, d + 2, y, "sand");
    for (let k = k0; k < k0 + d; k++) for (let i = i0; i < i0 + w; i++) {
      const wall = i === i0 || i === i0 + w - 1 || k === k0 || k === k0 + d - 1;
      G.set(i, y, k, wall ? "sandstone" : "smooth_sandstone");
      for (let t = 1; t <= 3; t++) if (wall) G.set(i, y + t, k, t === 2 && (i - i0) % 2 === 0 && (k === k0 || k === k0 + d - 1) && i !== i0 && i !== i0 + w - 1 ? "glass_pane" : "sandstone");
      G.set(i, y + 4, k, "cut_sandstone");
      if (wall && (i === i0 || i === i0 + w - 1) && (k === k0 || k === k0 + d - 1)) G.set(i, y + 5, k, "cut_sandstone");
    }
    /* a door facing the well */
    const dx = Math.round(-Math.cos(ang) * (w >> 1)), dz = Math.round(-Math.sin(ang) * (d >> 1));
    const di = Math.abs(dx) > Math.abs(dz) ? hx + Math.sign(dx) * (w >> 1) : hx, dk = Math.abs(dx) > Math.abs(dz) ? hz : hz + Math.sign(dz) * (d >> 1);
    G.set(di, y + 1, dk, "oak_door"); G.set(di, y + 2, dk, "oak_door|top");
    G.set(hx, y + 1, hz, h % 2 ? "composter" : "crafting_table");
  }
  return true;
}

function shipwreck(G: Grid, seed: number, ci: number, ck: number, floor: number, rx: number, rz: number): boolean {
  if (ci < -20 || ck < -20 || ci > G.w + 20 || ck > G.d + 20 || floor > SEA - 6) return false;
  const along = hash(seed, rx, rz, 60) < 0.5, L = 14, y = floor + 1;
  for (let a = -L / 2; a < L / 2; a++) for (let b = -2; b <= 2; b++) for (let t = 0; t < 4; t++) {
    const taper = Math.abs(a) > L / 2 - 3 ? Math.abs(a) - (L / 2 - 3) : 0;
    if (Math.abs(b) > 2 - Math.min(2, taper * 0.7) + (t > 0 ? 0 : -1)) continue;
    const hull = Math.abs(b) >= 2 - Math.min(2, taper * 0.7) - 0.01 || t === 0;
    if (!hull || hash(seed, a + rx * 99, b + t * 7, rz) < 0.18) continue;
    const i = ci + (along ? a : b), k = ck + (along ? b : a);
    G.set(i, y + t + (Math.abs(a) > 4 ? 1 : 0), k, t === 3 ? "spruce_slab" : "spruce_planks");
  }
  for (let t = 1; t < 8; t++) if (hash(seed, rx, rz, 70 + t) < 0.85) G.set(ci, y + t, ck, "spruce_log");
  G.set(ci + (along ? 3 : 0), y + 1, ck + (along ? 0 : 3), "chest");
  return true;
}

/** The seeded world as a picture grid (one cell per `step` blocks) and the best spot for each group: the atlas. */
export function seedAtlas(seedIn: string | number, size = 1536, step = 8): { seed: number; x0: number; z0: number; size: number; step: number; n: number; grid: Biome[]; spots: AtlasSpot[] } {
  const seed = seedOf(seedIn), x0 = -size / 2, z0 = -size / 2, n = size / step;
  const grid: Biome[] = new Array(n * n);
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) grid[b * n + a] = biomeAt(seed, x0 + a * step + step / 2, z0 + b * step + step / 2);
  const win = Math.round(96 / step), half = win >> 1;
  const groups = [...new Set(Object.values(GROUP))];
  const names: Record<string, string> = { plains: "Plains", forest: "Forest (oak & birch)", jungle: "Jungle", desert: "Desert", savanna: "Savanna (acacia)", taiga: "Taiga & snow", swamp: "Swamp", steppe: "Steppe (for the mammoth)", mountains: "Mountains (big caves)", beach: "Beach", ocean: "Ocean", reef: "Warm reef" };
  const spots: AtlasSpot[] = [];
  for (const grp of groups) {
    let best: { s: number; a: number; b: number } | null = null;
    for (let cb = half; cb < n - half; cb++) for (let ca = half; ca < n - half; ca++) {
      let hit = 0;
      for (let b = cb - half; b < cb + half; b += 2) for (let a = ca - half; a < ca + half; a += 2) if (GROUP[grid[b * n + a]!] === grp) hit++;
      const s = hit / ((win / 2) ** 2) - Math.hypot(ca - n / 2, cb - n / 2) / (n * 4);
      if (!best || s > best.s) best = { s, a: ca, b: cb };
    }
    if (best && best.s > 0.25) spots.push({ id: grp, name: names[grp] ?? grp, biome: grp, group: grp, x: x0 + best.a * step, z: z0 + best.b * step, note: `mostly ${(names[grp] ?? grp).toLowerCase()}`, mobs: MOBS[grp] ?? [] });
  }
  /* structures: the nearest desert village and shipwreck to the middle; a big cave under the highest mountain spot */
  const R = 192, structs: { kind: "village" | "shipwreck"; x: number; z: number; d: number }[] = [];
  for (let rz = Math.floor(z0 / R); rz < Math.ceil((z0 + size) / R); rz++) for (let rx = Math.floor(x0 / R); rx < Math.ceil((x0 + size) / R); rx++) {
    const sx = rx * R + 40 + Math.floor(hash(seed, rx, rz, 20) * (R - 80)), sz = rz * R + 40 + Math.floor(hash(seed, rx, rz, 21) * (R - 80)), b = biomeAt(seed, sx, sz);
    if (b === "desert") structs.push({ kind: "village", x: sx, z: sz, d: Math.hypot(sx, sz) });
    else if ((b === "ocean" || b === "warm_ocean") && hash(seed, rx, rz, 22) < 0.8 && heightAt(seed, sx, sz) <= SEA - 6) structs.push({ kind: "shipwreck", x: sx, z: sz, d: Math.hypot(sx, sz) });
  }
  for (const kind of ["village", "shipwreck"] as const) {
    const s = structs.filter((x) => x.kind === kind).sort((a, b) => a.d - b.d)[0];
    if (s) spots.push({ id: kind === "village" ? "desert_village" : "shipwreck", name: kind === "village" ? "Desert village" : "Shipwreck", biome: kind === "village" ? "desert" : "ocean", group: kind, x: s.x, z: s.z, note: kind === "village" ? "houses, a well, paths and a bell" : "a wrecked hull on the sea floor", mobs: MOBS[kind] ?? [] });
  }
  const m = spots.find((s) => s.group === "mountains");
  if (m) spots.push({ id: "big_cave", name: "Big cave", biome: "mountains", group: "cave", x: m.x, z: m.z, note: "big caves under the mountain (cut deep)", mobs: MOBS.cave! });
  return { seed, x0, z0, size, step, n, grid, spots };
}
