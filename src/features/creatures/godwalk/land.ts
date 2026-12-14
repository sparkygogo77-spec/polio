/**
 * 🌋 GODWALK (J, 13 Dec 2026: "simulate godzilla walking through every type of biome", "through villages"): the land he
 * crosses: sixteen squares, one per biome (and a bamboo jungle and a village), laid out by hand on the seeded
 * generator of `biomegen.ts` and walked in a snake. Import-free of three.js, so node tests run it.
 */
import { SEA, generatePlace, hash, village, type Biome, type GenPlace } from "../biomegen";

export type Square = { name: string; biome: Biome; /** ground height over the sea */ up: number; /** how rough */ rough: number };
const S = (name: string, biome: Biome, up: number, rough = 1.2): Square => ({ name, biome, up, rough });
/** In the order he walks them. */
export const SQUARES: readonly Square[] = [
  S("plains", "plains", 3), S("forest", "forest", 4), S("birch forest", "birch_forest", 4), S("jungle", "jungle", 4),
  S("bamboo jungle", "plains", 4), S("swamp", "swamp", 1, 0.8), S("river", "river", 2), S("savanna", "savanna", 4),
  S("desert", "desert", 4, 2), S("steppe", "steppe", 4), S("beach", "beach", 2, 0.5), S("warm sea", "warm_ocean", -5),
  S("mountains", "mountains", 11, 5), S("taiga", "taiga", 5), S("snowy land", "snowy", 4), S("village", "plains", 3, 0),
];
export const SIDE = 4, /** his own body is some 80 blocks long: a square has to hold him */ SQ = 80, SIZE = SIDE * SQ;
/** Column and row of the n-th square on the way (a snake: right, then back). */
export const cellAt = (n: number): [number, number] => { const row = Math.floor(n / SIDE), c = n % SIDE; return [row % 2 ? SIDE - 1 - c : c, row]; };
const ORDER: number[] = []; SQUARES.forEach((_, n) => { const [c, r] = cellAt(n); ORDER[r * SIDE + c] = n; });
/** Which square a spot of the sandbox (its middle is 0, 0) is in. */
export function squareAt(x: number, z: number): number { const c = Math.max(0, Math.min(SIDE - 1, Math.floor((x + SIZE / 2) / SQ))), r = Math.max(0, Math.min(SIDE - 1, Math.floor((z + SIZE / 2) / SQ))); return ORDER[r * SIDE + c]!; }
/** The middle of the n-th square, in the sandbox's blocks. */
export const middle = (n: number): [number, number] => { const [c, r] = cellAt(n); return [(c + 0.5) * SQ - SIZE / 2, (r + 0.5) * SQ - SIZE / 2]; };

const fade = (t: number) => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };
function smooth(i: number, k: number, size: number, salt: number) { const x = i / size, z = k / size, a = Math.floor(x), b = Math.floor(z), u = fade(x - a), v = fade(z - b), h = (p: number, q: number) => hash(4021, p, q, salt) * 2 - 1; return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - v) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * v; }
/** Height of one column: its square's, run into the next one's over the last blocks. */
function heightOf(i: number, k: number): number {
  const sq = (c: number, r: number) => SQUARES[ORDER[Math.max(0, Math.min(SIDE - 1, r)) * SIDE + Math.max(0, Math.min(SIDE - 1, c))]!]!;
  const x = i / SQ - 0.5, z = k / SQ - 0.5, c = Math.floor(x), r = Math.floor(z), run = SQ / 14, u = fade((x - c - 0.5) * run + 0.5), v = fade((z - r - 0.5) * run + 0.5);
  const of = (q: Square) => q.up + smooth(i, k, 14, 7) * q.rough - (q.biome === "river" ? 6 * Math.max(0, 1 - Math.abs(((i % SQ) - SQ / 2) + smooth(k, 3, 10, 5) * 4) / 8) : 0);
  return SEA + (of(sq(c, r)) * (1 - u) + of(sq(c + 1, r)) * u) * (1 - v) + (of(sq(c, r + 1)) * (1 - u) + of(sq(c + 1, r + 1)) * u) * v;
}

export const PLACE_ID = "godwalk";
export function walkPlace(): GenPlace {
  const vil = SQUARES.length - 1, bam = SQUARES.findIndex((s) => s.name === "bamboo jungle"), [vx, vz] = middle(vil), half = SIZE / 2;
  const place = generatePlace(PLACE_ID, 0, 0, SIZE, {
    id: PLACE_ID, name: "Godzilla's walk", depth: 6,
    at: (i, k) => { const wob = Math.round(smooth(i, k, 9, 11) * 3), n = squareAt(i - half + wob, k - half - wob); return { b: SQUARES[n]!.biome, h: heightOf(i, k) }; },
    dress: (G, ground) => {
      village(G, 77, vx + half, vz + half, ground, 1, 1);
      for (let i = 0; i < SIZE; i++) for (let k = 0; k < SIZE; k++) {
        if (squareAt(i - half, k - half) !== bam || hash(77, i, k, 3) > 0.16) continue;
        const g = ground(i, k), n = 6 + Math.floor(hash(77, i, k, 4) * 9);
        if (!/grass_block|dirt/.test(G.get(i, g, k))) continue;
        for (let t = 1; t <= n; t++) if (t === 1 || G.isAir(i, g + t, k)) G.set(i, g + t, k, "bamboo");
      }
    },
  });
  place.mobs = [];
  return place;
}
