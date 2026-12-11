/**
 * 🎞 ANIMCOURSE (J, 10 Dec 2026: "the 2nd place is its gonna be in its main domain, every time the helper is restarted
 * generate new simulated environments of the mobs in where they would be in game to make sure they have a place, i
 * want to see some good real spider web hammocks, modify the caves it lives in naturally to be larger to accomodate it
 * based off the size you should ask me for first for this type of job").
 *
 * A mob's home ground, made from a seed round the line it walks: blocks (floor, walls, roof, trees, kelp …) and silk
 * strands. The same seed gives the same ground; the Helper's start gives a new seed, so every restart is a new place.
 * The line itself is always clear: nothing is put where the body goes, and a cave is dug wider and higher than the size
 * J gave for the mob (`size`, blocks), never the other way round.
 *
 * Import-free (Node runs it in tests/animcourse.mjs).
 */

export type Habitat = "cave" | "sea" | "swamp" | "snow" | "jungle" | "plains" | "coast";
export const HABITATS: Record<Habitat, { name: string; words: string; sky: string; fog: [string, number, number]; asksSize: boolean }> = {
  cave: { name: "A cave", words: "a cave dug to its size, stalactites over it", sky: "#0b0d14", fog: ["#0b0d14", 5, 16], asksSize: true },
  sea: { name: "Open sea", words: "open water over a sea bed of sand, rock and kelp", sky: "#0a3a5c", fog: ["#0d4468", 3, 11], asksSize: false },
  swamp: { name: "A river bank", words: "a muddy bank with a river beside it, reeds and trees", sky: "#7fa6b8", fog: ["#8fb0b6", 8, 26], asksSize: false },
  snow: { name: "Snow plains", words: "snow, drifts, ice boulders and pines", sky: "#b9d4ec", fog: ["#dbe8f4", 7, 24], asksSize: false },
  jungle: { name: "Jungle", words: "tall trunks, a canopy overhead, vines and bushes", sky: "#6fae8a", fog: ["#5f9a78", 6, 20], asksSize: false },
  plains: { name: "Plains", words: "grass, low hills, a few oaks and rocks", sky: "#8fc0ee", fog: ["#a9d0f2", 9, 30], asksSize: false },
  coast: { name: "A coast", words: "sand running into the sea, rocks in the surf", sky: "#86bfe8", fog: ["#9ccbe9", 9, 30], asksSize: false },
};

/** Where a mob lives in the game, from its name. */
export function habitatOf(name: string): Habitat {
  const n = name.toLowerCase();
  if (/spider_?crab|crab|shark|megalodon|kraken|squid|whale|fish/.test(n)) return "sea";
  if (/spider|bat|nightbat|cave/.test(n)) return "cave";
  if (/croc|gator|lizard|boa|snake|frog/.test(n)) return "swamp";
  if (/mammoth|yeti|wolf|bear/.test(n)) return "snow";
  if (/orangutan|ape|monkey|wasp|parrot/.test(n)) return "jungle";
  if (/godzilla|kaiju|turtle/.test(n)) return "coast";
  return "plains";
}
/** Whether its home has silk hammocks slung across it. */
export const spinsHammocks = (name: string) => /spider/i.test(name) && !/crab/i.test(name);

export type Size = { w: number; h: number; d: number };
export type Block = { x: number; y: number; z: number; w: number; h: number; d: number; colour: string; /** Part of a wall or roof round the mob: cut away on the camera's side so it is seen. */ shell?: boolean };
export type Strand = { pts: number[]; colour: string };
export type Hammock = { left: [number, number, number]; right: [number, number, number]; rim: number; low: number; long: number; strands: number };
export type Ground = {
  habitat: Habitat; seed: number; /** Side of one block of scenery (bigger for a bigger mob, so the count stays small). */ unit: number;
  blocks: Block[]; strands: Strand[]; hammocks: Hammock[];
  /** The clear way along the line: half its width, and its height (a cave's roof never comes under this). */ clear: { half: number; high: number };
  /** Open water: the level of its surface. */ water: number | null; floor: number;
};

/** A whole number from a seed and a cell, then a fraction 0..1 from it. */
export function hash(seed: number, x: number, z: number, k = 0): number {
  let h = (seed ^ Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(k | 0, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}
/** Smooth noise 0..1 over cells `scale` wide. */
function noise(seed: number, x: number, z: number, scale: number, k = 0): number {
  const fx = x / scale, fz = z / scale, x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0;
  const s = (t: number) => t * t * (3 - 2 * t);
  const a = hash(seed, x0, z0, k), b = hash(seed, x0 + 1, z0, k), c = hash(seed, x0, z0 + 1, k), d = hash(seed, x0 + 1, z0 + 1, k);
  return a + (b - a) * s(tx) + (c - a) * s(tz) + (a - b - c + d) * s(tx) * s(tz);
}
/** A seed from words (the Helper's start time as text, a mob's name). */
export function seedOf(s: string | number): number {
  if (typeof s === "number") return (Math.floor(s) >>> 0) || 1;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h || 1;
}

const PAL = {
  stone: ["#6f7480", "#666b77", "#7a7f8b"], deep: ["#3f4350", "#383c48"], moss: "#55704a",
  sand: ["#d9cc93", "#cfc189", "#e0d49f"], gravel: "#857f7b", rock: ["#70757c", "#5f646b"],
  grass: ["#5f9b3c", "#588f38", "#69a544"], mud: ["#6b563c", "#5e4b34"], water: "#2f6f96", dirt: "#7a5636",
  snow: ["#f1f6fb", "#e6eef6"], ice: ["#a9d4ef", "#8fc3e6"], log: "#5d4326", pine: "#2d5a3f", leaf: ["#3f8a2f", "#357a28", "#4a9a38"], jungleLeaf: ["#2f7a2a", "#256a22"],
  kelp: ["#2f7d4f", "#3b8f5a"], coral: ["#e86f8a", "#f2a65a", "#b57be0"], reed: "#8aa04a", flower: ["#e8d44d", "#e25d5d", "#f2f2f2"],
  silk: "#e9edf5",
};
const of = <T,>(list: readonly T[], r: number): T => list[Math.min(list.length - 1, Math.floor(r * list.length))]!;

const MAX_CELLS = 5200;

/**
 * The ground round a line. `line` = points (x, z) along where the body goes, in blocks; `size` = the mob (for a cave:
 * the size J gave); `hammocks` slings silk hammocks across a cave.
 */
export function groundOf(habitat: Habitat, seedIn: string | number, line: readonly [number, number][], size: Size, opt: { hammocks?: boolean } = {}): Ground {
  const seed = seedOf(seedIn);
  const big = Math.max(size.w, size.d, 0.5);
  /* The body turns on the spot, so the clear way is as wide as its longest side, and a little more. */
  const half = big * 0.62 + 0.75;
  const high = habitat === "cave" ? size.h * 1.6 + 1.5 : size.h * 1.3 + 1;
  let unit = Math.max(1, Math.pow(2, Math.round(Math.log2(Math.max(1, big / 5)))));
  const pts = line.length ? line : [[0, 0] as [number, number]];
  let cells = new Map<string, { gx: number; gz: number; d: number; i: number }>();
  for (let tries = 0; tries < 6; tries++) {
    const band = half + unit * (habitat === "cave" ? 3 : 6), u = unit;
    cells = new Map();
    let last: [number, number] | null = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < u * 0.6 && i < pts.length - 1) continue;
      last = p;
      for (let gx = Math.floor((p[0] - band) / u); gx <= Math.ceil((p[0] + band) / u); gx++) for (let gz = Math.floor((p[1] - band) / u); gz <= Math.ceil((p[1] + band) / u); gz++) {
        const d = Math.hypot((gx + 0.5) * u - p[0], (gz + 0.5) * u - p[1]);
        if (d > band) continue;
        const key = `${gx},${gz}`, was = cells.get(key);
        if (!was) cells.set(key, { gx, gz, d, i }); else if (d < was.d) { was.d = d; was.i = i; }
      }
    }
    if (cells.size <= MAX_CELLS) break;
    unit *= 2;
  }
  const u = unit, blocks: Block[] = [], strands: Strand[] = [], hammocks: Hammock[] = [];
  const up = (v: number) => Math.ceil(v / u) * u;
  /* How far a cell's nearest edge is from the line: nothing nearer than `half` is ever built on. */
  const edge = (d: number) => d - u * 0.71;
  const floor = habitat === "sea" ? -up(size.h * 1.4 + u) : 0;
  const water = habitat === "sea" ? up(high * 2.2) : habitat === "swamp" || habitat === "coast" ? -u * 0.2 : null;
  const tree = (x: number, z: number, y: number, tall: number, r: number, leaves: readonly string[], trunk = PAL.log, wide = 3) => {
    blocks.push({ x, y: y + tall / 2, z, w: u * 0.8, h: tall, d: u * 0.8, colour: trunk });
    blocks.push({ x, y: y + tall + u * 0.5, z, w: u * wide, h: u * 1.2, d: u * wide, colour: of(leaves, r) });
    blocks.push({ x, y: y + tall + u * 1.5, z, w: u * (wide - 1.2), h: u, d: u * (wide - 1.2), colour: of(leaves, 1 - r) });
  };

  for (const c of cells.values()) {
    const { gx, gz, d } = c, x = (gx + 0.5) * u, z = (gz + 0.5) * u;
    const r = hash(seed, gx, gz, 1), r2 = hash(seed, gx, gz, 2), r3 = hash(seed, gx, gz, 3);
    const open = edge(d) < half;
    const out = Math.max(0, edge(d) - half) / u;
    /* The land rises gently away from the line (never on it). */
    const hill = open ? 0 : Math.round(noise(seed, gx, gz, 5, 4) * Math.min(3, out * 0.8)) * u;

    if (habitat === "cave") {
      const deep = noise(seed, gx, gz, 7, 5) > 0.62;
      blocks.push({ x, y: -u / 2, z, w: u, h: u, d: u, colour: deep ? of(PAL.deep, r) : r2 > 0.93 ? PAL.moss : of(PAL.stone, r) });
      if (!open) {
        /* A wall: rock from the floor up past the roof. */
        const tall = up(high * 1.5 + u * (1 + r * 3));
        blocks.push({ x, y: tall / 2, z, w: u, h: tall, d: u, colour: deep ? of(PAL.deep, r2) : of(PAL.stone, r2), shell: true });
        continue;
      }
      /* The roof arches: highest over the line, and never under the clear height. */
      const arch = 1 - Math.min(1, Math.max(0, edge(d)) / half) ** 2;
      const roof = up(high * (1.05 + 0.35 * arch) + noise(seed, gx, gz, 3, 6) * u);
      blocks.push({ x, y: roof + u, z, w: u, h: u * 2, d: u, colour: of(PAL.stone, r3), shell: true });
      if (r > 0.86 && roof - high > u * 0.5) {
        const len = Math.min(roof - high, u * (0.6 + r2 * 2.4)), thick = u * (0.3 + r3 * 0.3);
        blocks.push({ x: x + (r2 - 0.5) * u * 0.4, y: roof - len / 2, z: z + (r3 - 0.5) * u * 0.4, w: thick, h: len, d: thick, colour: of(PAL.stone, r2), shell: true });
      }
      continue;
    }

    if (habitat === "sea") {
      const dune = Math.round(noise(seed, gx, gz, 6, 4) * 2) * u * (open ? 0.5 : 1);
      const top = floor + dune;
      blocks.push({ x, y: top - u, z, w: u, h: u * 2, d: u, colour: noise(seed, gx, gz, 4, 7) > 0.7 ? PAL.gravel : of(PAL.sand, r) });
      if (r > 0.9) blocks.push({ x, y: top + u * 0.4, z, w: u * (0.8 + r2), h: u * 0.8, d: u * (0.8 + r3), colour: of(PAL.rock, r2) });
      else if (r > 0.8) blocks.push({ x, y: top + u * 0.3, z, w: u * 0.5, h: u * 0.6, d: u * 0.5, colour: of(PAL.coral, r2) });
      else if (r < 0.14) {
        /* Kelp: tall off the line, short under it so the body never swims through it. */
        const tall = open ? Math.min(u * 2, Math.max(0, -top - size.h * 0.9)) : u * (2 + r2 * 6);
        if (tall > u * 0.5) blocks.push({ x: x + (r2 - 0.5) * u * 0.5, y: top + tall / 2, z: z + (r3 - 0.5) * u * 0.5, w: u * 0.28, h: tall, d: u * 0.28, colour: of(PAL.kelp, r3) });
      }
      continue;
    }

    /* Land. A river (swamp) or the sea (coast) lies to one side of the line, never across it. */
    const wet = !open && ((habitat === "swamp" && noise(seed, gx, gz, 9, 8) > 0.55 && out > 0.5) || (habitat === "coast" && noise(seed, gx, gz, 14, 8) + out * 0.03 > 0.6));
    if (wet) {
      blocks.push({ x, y: -u * 0.6, z, w: u, h: u * 0.8, d: u, colour: PAL.water });
      if (habitat === "coast" && r > 0.93) blocks.push({ x, y: u * 0.2, z, w: u * (0.7 + r2), h: u * (0.8 + r3), d: u * (0.7 + r3), colour: of(PAL.rock, r2) });
      if (habitat === "swamp" && r > 0.9) blocks.push({ x, y: u * 0.5, z, w: u * 0.16, h: u * 1.4, d: u * 0.16, colour: PAL.reed });
      continue;
    }
    const top = hill;
    const skin = habitat === "snow" ? of(PAL.snow, r) : habitat === "coast" ? of(PAL.sand, r) : habitat === "swamp" ? (open || r > 0.5 ? of(PAL.mud, r2) : of(PAL.grass, r2)) : of(PAL.grass, r);
    blocks.push({ x, y: top - u, z, w: u, h: u * 2, d: u, colour: skin });
    if (open) {
      /* On the line: only what lies flat (a flower, a tuft), never anything to walk through. */
      if (habitat === "plains" && r > 0.95) blocks.push({ x: x + (r2 - 0.5) * u * 0.6, y: u * 0.06, z: z + (r3 - 0.5) * u * 0.6, w: u * 0.16, h: u * 0.12, d: u * 0.16, colour: of(PAL.flower, r2) });
      continue;
    }
    if (out < 1) continue;
    if (habitat === "snow") {
      if (r > 0.95) tree(x, z, top, u * (3 + r2 * 3), r3, [PAL.pine, "#e6eef6"], PAL.log, 2.6);
      else if (r > 0.9) blocks.push({ x, y: top + u * 0.6, z, w: u * (1 + r2), h: u * 1.2, d: u * (1 + r3), colour: of(PAL.ice, r2) });
      else if (r < 0.12) blocks.push({ x, y: top + u * 0.2, z, w: u, h: u * 0.4, d: u, colour: of(PAL.snow, r2) });
    } else if (habitat === "jungle") {
      /* Trunks carry the canopy above the clear height. */
      if (r > 0.86) tree(x, z, top, Math.max(u * 5, up(high + u * (1 + r2 * 4))), r3, PAL.jungleLeaf, "#4a3520", 4.2);
      else if (r > 0.72) blocks.push({ x, y: top + u * 0.5, z, w: u * 1.1, h: u, d: u * 1.1, colour: of(PAL.leaf, r2) });
      if (r2 > 0.93) { const tall = high + u * 4; strands.push({ pts: [x, top + tall, z, x + (r - 0.5) * u, top + tall * 0.5, z + (r3 - 0.5) * u, x, top + u * (0.5 + r * 2), z], colour: "#3f7a34" }); }
    } else if (habitat === "swamp") {
      if (r > 0.93) tree(x, z, top, u * (3 + r2 * 2), r3, PAL.leaf, "#4a3a28", 3.4);
      else if (r > 0.84) blocks.push({ x, y: top + u * 0.7, z, w: u * 0.16, h: u * 1.4, d: u * 0.16, colour: PAL.reed });
    } else if (habitat === "coast") {
      if (r > 0.95) blocks.push({ x, y: top + u * 0.4, z, w: u * (0.8 + r2), h: u * 0.8, d: u * (0.8 + r3), colour: of(PAL.rock, r2) });
    } else {
      if (r > 0.955) tree(x, z, top, u * (3 + r2 * 2), r3, PAL.leaf);
      else if (r > 0.93) blocks.push({ x, y: top + u * 0.35, z, w: u * (0.7 + r2 * 0.6), h: u * 0.7, d: u * (0.7 + r3 * 0.6), colour: of(PAL.rock, r2) });
      else if (r < 0.06) blocks.push({ x: x + (r2 - 0.5) * u * 0.6, y: top + u * 0.06, z: z + (r3 - 0.5) * u * 0.6, w: u * 0.16, h: u * 0.12, d: u * 0.16, colour: of(PAL.flower, r2) });
    }
  }

  if (habitat === "cave" && opt.hammocks && pts.length > 1) slingHammocks(seed, pts, size, half, high, u, strands, hammocks);
  return { habitat, seed, unit: u, blocks, strands, hammocks, clear: { half, high }, water, floor };
}

/**
 * Silk hammocks slung from wall to wall of a cave, over the mob's way (a real one: a sagging sheet of crossed threads,
 * narrow at its two anchors and wide in the middle, held up by guy lines to the roof, with a tangle of knock-down
 * threads over it). Its lowest thread stays above the mob's back.
 */
function slingHammocks(seed: number, pts: readonly [number, number][], size: Size, half: number, high: number, u: number, strands: Strand[], out: Hammock[]) {
  /* How far along the line each point is. */
  const far: number[] = [0];
  for (let i = 1; i < pts.length; i++) far.push(far[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  const total = far[far.length - 1]!;
  const gap = Math.max(size.d * 3, half * 4, 8);
  const n = Math.max(1, Math.min(7, Math.floor(total / gap)));
  for (let k = 0; k < n; k++) {
    const want = total <= gap ? total / 2 : gap * (k + 0.5 + (hash(seed, k, 77, 9) - 0.5) * 0.4);
    let i = far.findIndex((f) => f >= want); if (i < 1) i = Math.min(pts.length - 1, 1);
    const a = pts[i - 1]!, b = pts[i]!;
    let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const nx = tz, nz = -tx, cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
    const reach = half + u * 0.5;
    const rim = high * 1.02, low = Math.max(size.h * 1.15, rim - Math.min(reach * 0.5, rim - size.h * 1.15)), sag = rim - low;
    const long = Math.max(size.d * 0.45, 1.2);
    const L: [number, number, number] = [cx + nx * reach, rim, cz + nz * reach], R: [number, number, number] = [cx - nx * reach, rim, cz - nz * reach];
    const N = 14, J = 8;
    /* A point of the sheet: `a` 0..1 from the left anchor to the right, `s` -1..1 along the cave. */
    const at = (aa: number, s: number): [number, number, number] => {
      const belly = Math.sin(Math.PI * aa), wide = 0.12 + 0.88 * Math.sqrt(belly);
      return [L[0] + (R[0] - L[0]) * aa + tx * s * long * wide, rim - sag * belly * (1 - 0.3 * s * s), L[2] + (R[2] - L[2]) * aa + tz * s * long * wide];
    };
    let count = 0;
    const line = (p: number[], colour = PAL.silk) => { strands.push({ pts: p, colour }); count++; };
    for (let j = 0; j <= J; j++) { const s = -1 + (2 * j) / J, p: number[] = []; for (let q = 0; q <= N; q++) p.push(...at(q / N, s)); line(p); }
    for (let q = 1; q < N; q++) { const p: number[] = []; for (let j = 0; j <= J; j++) p.push(...at(q / N, -1 + (2 * j) / J)); line(p); }
    /* Guy lines from the rim of the sheet up to the roof, and the tangle over it. */
    const roof = high * 1.45;
    for (let g = 0; g < 10; g++) {
      const r = hash(seed, k, g, 10), r2 = hash(seed, k, g, 11), r3 = hash(seed, k, g, 12);
      const edgeP = at(0.12 + r * 0.76, g % 2 ? 1 : -1);
      line([...edgeP, edgeP[0] + (r2 - 0.5) * long * 1.2 + tx * (g % 2 ? 1 : -1) * long * 0.6, roof, edgeP[2] + (r3 - 0.5) * long * 1.2 + tz * (g % 2 ? 1 : -1) * long * 0.6]);
    }
    for (let g = 0; g < 14; g++) {
      const r = hash(seed, k, g, 13), r2 = hash(seed, k, g, 14), r3 = hash(seed, k, g, 15);
      const from = at(0.15 + r * 0.7, (r2 - 0.5) * 1.6);
      line([...from, from[0] + (r3 - 0.5) * reach * 0.8, roof, from[2] + (r - 0.5) * reach * 0.8]);
    }
    out.push({ left: L, right: R, rim, low, long, strands: count });
  }
}
