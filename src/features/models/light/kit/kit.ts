/**
 * 💎 LIGHTLAB (J, 13 Dec 2026: "redesign block textures, start with diamond blocks iron, nether bricks, polished blackstone,
 * polished deepslate stuff, gold blocks, quartz blocks all types, and some lava"): the new blocks, drawn dot by dot in code.
 *
 * A block is not only a colour here: every dot also has a height (it stands out or lies back), a roughness (how blurred it
 * mirrors), metal or not, and a glow. The light does the shading, so the colours stay plain and few, as the game's are.
 * 16 or 32 dots a side, no photos. Each block has four takes that differ in their shape, not only their tone.
 *
 * Import-free: the sandbox, the resource pack's maker and the tests all run this one file.
 */
export type Take = { id: string; name: string; why: string };
export type Block = {
  id: string; name: string; family: string; takes: Take[];
  /** pictures in its loop (lava moves) */ frames: number;
  /** how deep its lowest dots lie, in blocks */ deep: number;
  /** its light, when it glows */ glow?: [number, number, number];
  /** what the game calls its pictures */ files: string[];
  /** a different picture on the top and bottom */ top?: string;
};
/** What one dot is: tone along the block's own few colours, height, roughness, metal, glow, or another set of colours. */
type Dot = { t: number; h: number; r: number; m?: number; g?: number; pal?: string[] };
export type Pixels = { n: number; colour: Float32Array; height: Float32Array; rough: Float32Array; metal: Float32Array; glow: Float32Array };
export const SIDE = 32, LAVA_FRAMES = 24;

const fr = (v: number) => v - Math.floor(v), cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mod = (a: number, n: number) => ((a % n) + n) % n;
const hash = (x: number, y: number, s: number) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Soft noise that meets itself at the block's edge (`p` waves a block). */
const soft = (x: number, y: number, p: number, s: number) => {
  const i = Math.floor(x), j = Math.floor(y), u = fr(x), v = fr(y), a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), k = (q: number, w: number) => hash(mod(q, p), mod(w, p), s);
  return (k(i, j) * (1 - a) + k(i + 1, j) * a) * (1 - b) + (k(i, j + 1) * (1 - a) + k(i + 1, j + 1) * a) * b;
};
/** The nearest of `p` × `p` scattered points: how far, how far the second, and which. */
const cells = (x: number, y: number, p: number, s: number) => {
  const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0, cx = 0, cy = 0;
  for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
    const q = mod(i + u, p), w = mod(j + v, p), dx = i + u + 0.15 + 0.7 * hash(q, w, s) - x, dy = j + v + 0.15 + 0.7 * hash(q, w, s + 1) - y, d = Math.hypot(dx, dy);
    if (d < a) { b = a; a = d; id = q * 31 + w * 7; cx = dx; cy = dy; } else if (d < b) b = d;
  }
  return { a, b, id, cx, cy };
};
/** How far a dot is from the block's edge, in dots (0 the outermost). */
const rim = (x: number, y: number, n: number) => Math.min(x, y, n - 1 - x, n - 1 - y);
/** Bricks: `rows` of them `len` dots long, every other row moved over; `inn` under 0 in the joint, else how far in. */
const bricks = (x: number, y: number, n: number, rows: number, len: number) => {
  const tall = n / rows, row = Math.floor(y / tall), at = mod(x + (row % 2) * len * 0.5, n), col = Math.floor(at / len), u = at - col * len, v = y - row * tall;
  return { row, col, u, v, inn: Math.min(u, v, len - 2 - u, tall - 2 - v), id: row * 17 + col * 5 };
};

const PAL = {
  diamond: ["#0f6f78", "#1b98a0", "#2fc3c6", "#5fe3df", "#96f3ea", "#d4fff8"], iron: ["#8d9095", "#a9adb2", "#c2c5c9", "#d8dadd", "#ecedee"],
  gold: ["#9c5a08", "#c9820f", "#eaa91e", "#fbcb3a", "#ffe26a", "#fff3a8"], nether: ["#190a0d", "#2a1115", "#3b181d", "#4c2026", "#602a30"],
  ember: ["#5a1404", "#b8360a", "#ff7a1c", "#ffc14a"], black: ["#17141c", "#221f29", "#2f2b37", "#3d3947", "#504b5b"], blackGold: ["#8a5a10", "#d79a24", "#ffd35c"],
  slate: ["#1f2024", "#2d2e33", "#3c3d43", "#4c4d54", "#606169"], quartz: ["#bdb2a6", "#d3cabf", "#e5ded5", "#f2ede6", "#fbf9f5"],
  lava: ["#2a0a05", "#5e1405", "#a82c06", "#dc4d08", "#f8780f", "#ffa424", "#ffd157"],
};
const N = { A: 16, B: 16, C: 32, D: 32 } as Record<string, number>;

/** Walls of bricks: four lays (two rows, long and thin, chipped and fine, mixed sizes). */
function wall(x: number, y: number, n: number, k: string, seed: number, gloss: number): Dot {
  const s = hash(x, y, seed);
  if (k === "D") {
    const r = Math.floor(y / 16), b = y % 16, big = (Math.floor(x / 16) + r) % 2 === 0, hh = big ? 16 : 8, bb = b % hh;
    if (x % 16 === 15 || bb === hh - 1) return { t: 0, h: 0, r: 0.8 };
    const id = hash(Math.floor(x / 16) * 3 + Math.floor(b / hh), r, seed + 3);
    return { t: 0.3 + 0.35 * id + 0.12 * s + (bb === 0 ? 0.16 : 0), h: 0.72 + 0.28 * id, r: gloss + 0.15 * s };
  }
  const q = bricks(x, y, n, k === "A" ? 2 : 4, k === "C" ? 16 : n), b = hash(q.id, 2, seed + 1);
  if (q.inn < 0) return { t: 0.02, h: 0, r: 0.85 };
  if (k === "C" && q.inn < 2 && hash(x >> 1, y >> 1, seed + 5) > 0.8) return { t: 0.12, h: 0.45, r: 0.8 };
  return { t: 0.32 + 0.28 * b + 0.14 * s + (q.v < (n > 16 ? 2 : 1) ? 0.2 : 0), h: 0.86 + 0.14 * b - (q.inn === 0 && n > 16 ? 0.16 : 0), r: gloss + 0.16 * s };
}
/** A carved block: a little picture cut into a polished face. Eight marks a row, mirrored: # out, . cut in, o the edge. */
const mark = (rows: string[], x: number, y: number, n: number) => { const k = n / 16, i = Math.floor(x / k), j = Math.floor(y / k); return rows[j]?.[i < 8 ? i : 15 - i] ?? "o"; };
function carved(x: number, y: number, n: number, k: string, art: Record<string, string>, gloss: number): Dot {
  const rows = art[k]!.split(" "), c = mark(rows, x, y, n), s = hash(x, y, 101), edge = n > 16 && (mark(rows, x, y - 1, n) !== c || mark(rows, x - 1, y, n) !== c);
  if (c === "o") return { t: 0.1 + 0.1 * s, h: 0.15, r: gloss + 0.35 };
  if (c === ".") return { t: 0.06 + 0.08 * s, h: edge ? 0.45 : 0.3, r: gloss + 0.3 };
  return { t: 0.5 + 0.18 * s + (edge ? 0.25 : 0), h: edge ? 0.86 : 1, r: gloss + 0.08 * s };
}
const ART = {
  black: {
    A: "oooooooo o####### o#...... o#.##### o#.#.... o#.#.### o#.#.#.. o#.#.#.# o#.#.#.# o#.#.#.. o#.#.### o#.#.... o#.##### o#...... o####### oooooooo",
    B: "oooooooo o####### o#.....# o#.###.# o#.#.#.. o#.###.# o#.....# o###.### o###.### o#...... o#.####. o#.#..#. o#.####. o#...... o####### oooooooo",
    C: "oooooooo o####### o##....# o#..##.. o#.####. o#.#..## o#.#.#.. o#.#.#.# o#.#.#.# o#.#.#.. o#.#..## o#.####. o#..##.. o##....# o####### oooooooo",
    D: "oooooooo o####### o##.#### o#...### o##.#.## o###...# o####### o#...... o#.##### o#.#.#.# o#.##### o#...... o####### o##.#.#. o####### oooooooo",
  },
  slate: {
    A: "oooooooo o####### o#...... o#.####. o#.#..#. o#.#.##. o#.#.... o#.##### o#.##### o#.#.... o#.#.##. o#.#..#. o#.####. o#...... o####### oooooooo",
    B: "oooooooo o####### o####### o#...... o#.##### o#.##..# o#.##..# o#.##### o#.##### o#.#.#.# o#.#.#.# o#.##### o#...... o####### o####### oooooooo",
    C: "oooooooo o####### o#.##.## o#..##.. o##..##. o#.#..## o#.##..# o##.##.. o##.##.. o#.##..# o#.#..## o##..##. o#..##.. o#.##.## o####### oooooooo",
    D: "oooooooo o####### o###.... o##.#### o#.##### o#.##... o#.##..# o#.##.## o#.##..# o#.##... o#.##### o##.#### o###.... o####### o####### oooooooo",
  },
  quartz: {
    A: "oooooooo o####### o#...... o#.##### o#.#.... o#.#.##. o#.#..#. o#.####. o#...... o####### o#.#.#.# o#.#.#.# o#.#.#.# o####### o####### oooooooo",
    B: "oooooooo o####### o###.... o##.#### o#.##... o#.#.### o#.#.#.. o#.#.#.# o#.#.#.# o#.#.#.. o#.#.### o#.##... o##.#### o###.... o####### oooooooo",
    C: "oooooooo o####### o#.....# o#.###.# o#.#.#.# o#.#...# o#.##### o#...... o#...... o#.##### o#.#...# o#.#.#.# o#.###.# o#.....# o####### oooooooo",
    D: "oooooooo o####### o######. o#####.# o####.#. o###.#.# o##.#.#. o#.#.#.# o#.#.#.# o##.#.#. o###.#.# o####.#. o#####.# o######. o####### oooooooo",
  },
};

type Draw = (x: number, y: number, n: number, take: string, f: number) => Dot;
const DRAW: Record<string, { pal: string[]; at: Draw }> = {
  diamond_block: { pal: PAL.diamond, at: (x, y, n, k) => {
    const e = rim(x, y, n), s = hash(x, y, 3);
    if (k === "A") {
      if (e === 0) return { t: 0.12 + 0.1 * s, h: 0.35, r: 0.2 };
      if (e === 1) return { t: 0.72, h: 1, r: 0.06 };
      const g = mod(x + y, 8); return { t: g < 2 ? 0.92 : g === 4 ? 0.36 : 0.5 + 0.18 * s, h: 0.62 + (g < 2 ? 0.12 : 0), r: g < 2 ? 0.03 : 0.1 };
    }
    if (k === "B") {
      const a = mod(x, 4) - 1.5, b = mod(y, 4) - 1.5, up = Math.abs(a) < Math.abs(b) || (Math.abs(a) === Math.abs(b) && b < 0), t = up ? (b < 0 ? 0.95 : 0.3) : a < 0 ? 0.7 : 0.45;
      return { t: t - 0.08 * s, h: 1 - Math.max(Math.abs(a), Math.abs(b)) / 2.2, r: 0.05 };
    }
    if (k === "C") {
      const a = x - 15.5, b = y - 15.5, d = Math.max(Math.abs(a), Math.abs(b), (Math.abs(a) + Math.abs(b)) * 0.72);
      if (e === 0) return { t: 0.05, h: 0.1, r: 0.25 };
      if (d > 14.6) return { t: 0.2 + 0.08 * s, h: 0.28, r: 0.16 };
      if (d < 6.5) return { t: 0.8 + (a + b < -3 ? 0.16 : 0), h: 1, r: 0.02 };
      const w = Math.floor(mod((Math.atan2(b, a) / Math.PI) * 4 + 0.5, 8)); return { t: [0.3, 0.42, 0.34, 0.5, 0.74, 0.97, 0.82, 0.5][w]!, h: cl(1 - (d - 6.5) / 11), r: 0.04 };
    }
    const c = cells(x / 8, y / 8, 4, 21), edge = c.b - c.a;
    return { t: edge < 0.1 ? 0.97 : 0.25 + 0.5 * hash(c.id, 1, 5) + (c.cx + c.cy) * 0.28, h: cl(0.35 + 0.5 * hash(c.id, 2, 5) + c.cx * 0.35 - c.cy * 0.25), r: edge < 0.1 ? 0.02 : 0.06 };
  } },
  iron_block: { pal: PAL.iron, at: (x, y, n, k) => {
    const e = rim(x, y, n), s = hash(x, y, 8);
    if (k === "A") { const v = y % 4; return { t: v === 3 ? 0.1 : v === 0 ? 0.95 : 0.6 + 0.2 * hash(x >> 2, y, 4), h: v === 3 ? 0.25 : v === 0 ? 0.95 : 0.85, r: v === 3 ? 0.55 : 0.3 + 0.08 * s, m: 0.78 }; }
    if (k === "B") {
      const a = Math.min(x, n - 1 - x), b = Math.min(y, n - 1 - y), bolt = a >= 1 && a <= 2 && b >= 1 && b <= 2;
      if (e === 0) return { t: 0.15, h: 0.2, r: 0.5, m: 0.78 };
      if (e < 3) return { t: bolt ? 0.98 : 0.72 + 0.1 * s, h: bolt ? 1 : 0.72, r: bolt ? 0.12 : 0.28, m: 0.78 };
      return e === 3 ? { t: 0.22, h: 0.3, r: 0.45, m: 0.78 } : { t: 0.55 + 0.2 * hash(0, y, 9) + 0.06 * s, h: 0.55, r: 0.2, m: 0.78 };
    }
    if (k === "C") {
      const a = mod(x, 16), b = mod(y, 16), turn = (x >> 4) ^ (y >> 4), l = hash(turn ? x : Math.floor(x / 5), turn ? Math.floor(y / 5) : y, 12), lip = a === 0 || b === 0;
      return a === 15 || b === 15 ? { t: 0.05, h: 0, r: 0.55, m: 0.78 } : { t: lip ? 0.96 : 0.5 + 0.32 * l, h: lip ? 0.8 : 1 - 0.06 * l, r: 0.2 + 0.2 * l, m: 0.78 };
    }
    const c = cells(x / 4, y / 4, 8, 33), q = bricks(x, y, n, 4, 16);
    return q.inn < 0 ? { t: 0.06, h: 0, r: 0.6, m: 0.78 } : { t: 0.45 + 0.4 * c.a + 0.1 * hash(q.id, 1, 2), h: 0.7 + 0.3 * cl(c.a * 1.3) - (q.inn === 0 ? 0.15 : 0), r: 0.24 + 0.16 * (1 - c.a), m: 0.78 };
  } },
  gold_block: { pal: PAL.gold, at: (x, y, n, k) => {
    const e = rim(x, y, n), s = hash(x, y, 14);
    if (k === "A") {
      if (e === 0) return { t: x === 0 || y === 0 ? 0.7 : 0.2, h: 0.45, r: 0.24, m: 0.85 };
      const g = mod(x - y, 7); return { t: e === 1 ? 0.88 : g === 0 ? 0.97 : g === 3 ? 0.42 : 0.6 + 0.12 * s, h: e === 1 ? 1 : 0.72 + (g === 0 ? 0.1 : 0), r: g === 0 ? 0.06 : 0.16, m: 0.85 };
    }
    if (k === "B") { const q = bricks(x, y, n, 4, 8); return q.inn < 0 ? { t: 0.02, h: 0, r: 0.5, m: 0.85 } : { t: q.v < 1 ? 0.95 : q.inn === 0 ? 0.45 : 0.7 + 0.08 * s, h: q.inn === 0 ? 0.6 : 1, r: q.inn === 0 ? 0.2 : 0.1, m: 0.85 }; }
    if (k === "C") { const c = cells((x * 6) / n, (y * 6) / n, 6, 41); return { t: cl(0.3 + 0.65 * c.a + (c.cx + c.cy) * 0.2), h: cl(0.25 + c.a), r: 0.08 + 0.14 * (1 - c.a), m: 0.85 }; }
    if (e === 0) return { t: 0.1, h: 0.15, r: 0.3, m: 0.85 };
    if (e < 6) { const p = mod(e === Math.min(x, n - 1 - x) ? y : x, 5), line = e === 1 || e === 5 || (e === 3 && p < 4) || (p === 0 && e < 4); return { t: line ? 0.9 : 0.25, h: line ? 1 : 0.4, r: line ? 0.08 : 0.35, m: 0.85 }; }
    const a = x - 15.5, b = y - 15.5, d = Math.hypot(a, b), ray = Math.abs(mod((Math.atan2(b, a) / Math.PI) * 8, 1) - 0.5) * 2 > 0.45;
    if (d < 3.6) return { t: 0.97, h: 1, r: 0.05, m: 0.85 };
    if (d < 4.8) return { t: 0.2, h: 0.35, r: 0.3, m: 0.85 };
    return d < 9.4 && ray ? { t: 0.85, h: 0.9 - d * 0.02, r: 0.08, m: 0.85 } : { t: 0.52 + 0.08 * s, h: 0.5, r: 0.22, m: 0.85 };
  } },
  nether_bricks: { pal: PAL.nether, at: (x, y, n, k) => {
    const s = hash(x, y, 17);
    if (k === "D") {
      const c = n / 4, i = Math.floor(x / c), j = Math.floor(y / c), up = (i + j) % 2, u = up ? x % c : y % c, v = up ? y % c : x % c, half = c / 2, uu = u % half, lip = uu === 1 || v === 1;
      return uu === 0 || v === 0 ? { t: 0, h: 0, r: 0.95 } : { t: 0.4 + 0.35 * hash(i * 2 + Math.floor(u / half), j, 6) + 0.12 * s + (lip ? 0.16 : 0), h: lip ? 0.75 : 0.92 - 0.1 * s, r: 0.42 + 0.2 * s };
    }
    const q = bricks(x, y, n, 4, n / 2), b = hash(q.id, 3, 7);
    /* embers: the bricks' corners have burnt away */
    const burnt = k === "B" && (q.u === 0 || q.u === n / 2 - 2) && (q.v === 0 || q.v === 2) && hash(x, y, 24) > 0.55;
    if (q.inn < 0 || burnt) { if (k !== "B") return { t: 0, h: 0, r: 0.95 }; const g = cl(soft(x / 4, y / 4, 4, 5) * 1.7 - 0.45); return { t: g, h: 0, r: 0.9, g: g * 0.9, pal: PAL.ember }; }
    if (k === "C" && q.inn < 2 && hash(x >> 1, y >> 1, 23) > 0.72) return { t: 0.1, h: 0.35, r: 0.85 };
    return { t: 0.38 + 0.3 * b + 0.16 * s + (q.v < (n > 16 ? 2 : 1) ? 0.16 : 0), h: (k === "B" ? 0.74 + 0.26 * b : 0.82 + 0.12 * b) - (q.inn === 0 ? 0.14 : 0) - (k === "C" ? 0.12 * soft(x / 4, y / 4, 8, 3) : 0), r: 0.36 + 0.25 * s };
  } },
  polished_blackstone: { pal: PAL.black, at: (x, y, n, k) => {
    const e = rim(x, y, n), s = hash(x, y, 19), l = soft((x * 4) / n, (y * 4) / n, 4, 11);
    if (k === "A") return e === 0 ? { t: x === 0 || y === 0 ? 0.85 : 0.08, h: 0.5, r: 0.4 } : { t: 0.35 + 0.3 * l + 0.12 * s, h: 1, r: 0.16 + 0.12 * s };
    if (k === "B") return e === 0 ? { t: 0.06, h: 0.3, r: 0.5 } : hash(x, y, 77) > 0.93 && e > 1 ? { t: 0.5 + 0.5 * s, h: 0.9, r: 0.14, m: 1, pal: PAL.blackGold } : { t: 0.3 + 0.35 * l, h: 1, r: 0.12 };
    if (k === "C") { const v = Math.abs(soft(x / 8 + soft(x / 4, y / 4, 8, 6), y / 8 + 0.6 * soft(x / 8, y / 8, 4, 9), 4, 31) - 0.5); return e === 0 ? { t: 0.05, h: 0.2, r: 0.5 } : v < 0.035 ? { t: 0.95, h: 0.94, r: 0.1 } : { t: 0.22 + 0.35 * l, h: 1, r: 0.07 }; }
    const a = mod(x, 16), b = mod(y, 16), d = Math.abs(a - 7) + Math.abs(b - 7);
    if (a === 15 || b === 15) return { t: 0, h: 0, r: 0.6 };
    if (d === 5) return { t: 0.02, h: 0.35, r: 0.6 };
    return d < 5 ? { t: 0.62 + 0.14 * s, h: 1, r: 0.1 } : { t: 0.3 + 0.2 * l, h: 0.8, r: 0.2 };
  } },
  polished_blackstone_bricks: { pal: PAL.black, at: (x, y, n, k) => wall(x, y, n, k, 51, 0.16) },
  chiseled_polished_blackstone: { pal: PAL.black, at: (x, y, n, k) => carved(x, y, n, k, ART.black, 0.14) },
  polished_deepslate: { pal: PAL.slate, at: (x, y, n, k) => {
    const e = rim(x, y, n), s = hash(x, y, 29), band = soft((x * 2) / n, (y * 8) / n, 8, 15);
    if (k === "A") return e === 0 ? { t: x === 0 || y === 0 ? 0.8 : 0.1, h: 0.45, r: 0.45 } : { t: 0.35 + 0.3 * band + 0.12 * s, h: 1, r: 0.22 + 0.1 * s };
    if (k === "B") return e === 0 ? { t: 0.05, h: 0.15, r: 0.6 } : e === 1 ? { t: 0.75, h: 0.75, r: 0.2 } : { t: 0.3 + 0.4 * band, h: 1, r: 0.14 };
    if (k === "C") { const l = soft(x / 16 + 0.4 * band, (y * 12) / n, 12, 35); return e === 0 ? { t: 0.06, h: 0.2, r: 0.6 } : { t: 0.18 + 0.66 * l, h: 0.82 + 0.18 * l, r: 0.1 + 0.18 * (1 - l) }; }
    const low = y >= 16, d = y % 16; return d === 15 || x === (low ? 16 : 0) ? { t: 0, h: 0, r: 0.7 } : { t: 0.3 + 0.4 * band + (d === 0 ? 0.2 : 0), h: 0.9 + 0.1 * band, r: 0.16 + 0.12 * s };
  } },
  deepslate_bricks: { pal: PAL.slate, at: (x, y, n, k) => wall(x, y, n, k, 61, 0.3) },
  deepslate_tiles: { pal: PAL.slate, at: (x, y, _n, k) => {
    const c = k === "B" ? 4 : k === "D" ? 16 : 8, a = mod(x, c), b = mod(y, c), i = Math.floor(x / c), j = Math.floor(y / c), id = hash(i, j, 71), s = hash(x, y, 37);
    if (a === c - 1 || b === c - 1) return { t: 0.02, h: 0, r: 0.75 };
    if (k === "D") { const up = a + b < c - 1; return { t: (up ? 0.6 : 0.3) + 0.12 * s + 0.15 * id, h: up ? 1 : 0.72, r: 0.2 + 0.1 * s }; }
    return { t: 0.25 + 0.4 * id + 0.14 * s + (b === 0 ? 0.14 : 0), h: 0.72 + 0.28 * id, r: 0.18 + 0.22 * hash(j, i, 3) };
  } },
  chiseled_deepslate: { pal: PAL.slate, at: (x, y, n, k) => carved(x, y, n, k, ART.slate, 0.26) },
  quartz_block: { pal: PAL.quartz, at: (x, y, n, k) => {
    const e = rim(x, y, n), s = hash(x, y, 43), l = soft((x * 4) / n, (y * 4) / n, 4, 27);
    if (k === "A") return e === 0 ? { t: 0.3, h: 0.6, r: 0.3 } : { t: 0.66 + 0.25 * l, h: 1, r: 0.14 + 0.08 * s };
    if (k === "B") return e === 0 ? { t: 0.08, h: 0.2, r: 0.4 } : e === 2 ? { t: 0.3, h: 0.6, r: 0.3 } : { t: e === 1 ? 0.95 : 0.7 + 0.2 * l, h: e === 1 ? 1 : 0.85, r: 0.12 };
    if (k === "C") {
      const v = Math.abs(soft(x / 8 + soft(x / 8, y / 8, 4, 2), y / 8 + soft(x / 4, y / 4, 8, 4) * 0.7, 4, 47) - 0.5);
      return e === 0 ? { t: 0.35, h: 0.55, r: 0.25 } : v < 0.03 ? { t: 0.12, h: 0.95, r: 0.14 } : v < 0.07 ? { t: 0.45, h: 0.98, r: 0.1 } : { t: 0.75 + 0.22 * l, h: 1, r: 0.06 };
    }
    const d = mod(x + y, 16) >= 8; return mod(x + y, 8) === 0 ? { t: 0.2, h: 0.35, r: 0.3 } : { t: (d ? 0.82 : 0.62) + 0.1 * s, h: d ? 1 : 0.82, r: d ? 0.08 : 0.2 };
  } },
  smooth_quartz: { pal: PAL.quartz, at: (x, y, n, k) => {
    const s = hash(x, y, 53), l = soft((x * 4) / n, (y * 4) / n, 4, 66), w = soft((x * 2) / n, (y * 8) / n, 8, 12), cut = s > 0.93;
    if (k === "A") return { t: 0.7 + 0.2 * l, h: 1, r: 0.2 };
    if (k === "B") return { t: 0.68 + 0.2 * s, h: 1 - 0.12 * s, r: 0.4 };
    if (k === "C") return { t: 0.6 + 0.38 * w, h: 0.94 + 0.06 * w, r: 0.07 };
    return { t: cut ? 0.35 : 0.74 + 0.18 * l, h: cut ? 0.5 : 1, r: cut ? 0.02 : 0.16 };
  } },
  quartz_bricks: { pal: PAL.quartz, at: (x, y, n, k) => { const d = wall(x, y, n, k, 81, 0.12); return { ...d, t: d.h < 0.05 ? 0.06 : 0.5 + d.t * 0.48 }; } },
  chiseled_quartz_block: { pal: PAL.quartz, at: (x, y, n, k) => { const d = carved(x, y, n, k, ART.quartz, 0.12); return { ...d, t: d.h < 0.2 ? 0.15 : d.h < 0.6 ? 0.34 : 0.7 + d.t * 0.25 }; } },
  quartz_pillar: { pal: PAL.quartz, at: (x, y, _n, k) => {
    const s = hash(x, y, 59), c = k === "A" ? 4 : k === "D" ? 16 : 8, u = mod(x, c), round = Math.sin(((u + 0.5) / c) * Math.PI);
    if (u === 0) return { t: 0.06, h: 0, r: 0.35 };
    return k === "D" && y % 16 === 0 ? { t: 0.12, h: 0.1, r: 0.35 } : { t: 0.42 + 0.5 * round + 0.06 * s, h: 0.35 + 0.65 * round, r: 0.08 + 0.1 * (1 - round) };
  } },
  quartz_pillar_top: { pal: PAL.quartz, at: (x, y, n, k) => {
    const a = x - (n - 1) / 2, b = y - (n - 1) / 2, d = n === 16 ? Math.max(Math.abs(a), Math.abs(b)) : Math.hypot(a, b) * (k === "D" ? 1 : 0.9), w = n / (k === "B" ? 4 : 8), g = mod(d, w) < 1;
    return rim(x, y, n) === 0 ? { t: 0.25, h: 0.4, r: 0.3 } : { t: g ? 0.14 : 0.72 + 0.2 * hash(Math.floor(d / w), 1, 4), h: g ? 0.2 : 0.9 + 0.1 * (1 - d / n), r: g ? 0.35 : 0.1 };
  } },
  lava_still: { pal: PAL.lava, at: (x, y, n, k, f) => {
    /* round in time: the noise is walked along a circle, so the last picture meets the first */
    const p = (f / LAVA_FRAMES) * Math.PI * 2, c = Math.cos(p), s = Math.sin(p), u = x / n, v = y / n;
    const wave = (q: number, z: number) => (soft(u * q + 0.6 * c, v * q + 0.6 * s, q, z) + soft(u * q + 0.5 - 0.6 * s, v * q + 0.5 + 0.6 * c, q, z)) / 2;
    const flow = wave(4, 91) + 0.5 * wave(8, 92) - 0.25 * Math.sin((u + v) * Math.PI * 2 + 12 * wave(2, 94));
    if (k === "A") { const t = cl(0.45 + (flow - 0.72) * 1.5); return { t: 0.16 + 0.82 * t, h: 0.3 + 0.6 * t, r: 0.45, g: 0.22 + 0.6 * t }; }
    const q = k === "D" ? 3 : 4, cell = cells(u * q + 0.12 * c, v * q + 0.12 * s, q, k === "C" ? 96 : 95), hot = cl(1 - (cell.b - cell.a) / (k === "B" ? 0.3 : k === "C" ? 0.2 : 0.36)) * (0.75 + 0.35 * flow);
    if (k === "C") { const t = cl(hot + (flow - 0.6) * 0.8); return { t: 0.06 + 0.92 * t, h: cl(0.95 - t * 0.8), r: 0.85 - 0.4 * t, g: cl(t * 1.15 - 0.12) }; }
    return hot > 0.12 ? { t: 0.3 + 0.7 * hot, h: 0.35 - 0.3 * hot, r: 0.4, g: cl(0.2 + hot) } : { t: 0.02 + 0.15 * hash(x, y, 97), h: 0.75 + 0.25 * hash(cell.id, 4, 98) - 0.1 * hash(x, y, 99), r: 0.9, g: 0 };
  } },
};

const T = (id: string, name: string, why: string): Take => ({ id, name, why });
const B = (id: string, name: string, family: string, takes: Take[], more: Partial<Block> = {}): Block => ({ id, name, family, takes, frames: 1, deep: 0.1, files: [id], ...more });
const LAY = (what: string) => [T("A", "Two rows", `${what} in two long rows, as the game lays them`), T("B", "Long and thin", "Four thin rows, calm from far off"), T("C", "Worn", "Small bricks with chipped corners"), T("D", "Mixed stones", "Big stones beside split ones, each at its own height")];
export const KIT: Block[] = [
  B("diamond_block", "Diamond block", "Diamond", [T("A", "Glint", "The game's framed face, with slanted glints that mirror more"), T("B", "Cut gems", "Sixteen little gems, each with four cut faces"), T("C", "One stone", "One big cut diamond, its faces turned to the light"), T("D", "Crystal", "Broken crystal, every shard at its own height")], { deep: 0.12 }),
  B("iron_block", "Iron block", "Iron", [T("A", "Bars", "The game's level bars, polished, with real grooves"), T("B", "Bolted plate", "A framed plate with a bolt in each corner"), T("C", "Brushed", "Four plates brushed this way and that"), T("D", "Hammered", "Hand-beaten plates, laid like bricks")], { deep: 0.08 }),
  B("gold_block", "Gold block", "Gold", [T("A", "Glint", "The game's framed face with slanted glints"), T("B", "Ingots", "Stacked ingots with dark gaps"), T("C", "Beaten", "Beaten gold: every dent throws its own light"), T("D", "Sun", "A carved sun in a key border")]),
  B("nether_bricks", "Nether bricks", "Nether", [T("A", "Laid deep", "The game's bricks with deep dark joints"), T("B", "Embers", "Fire still glows in the joints"), T("C", "Worn", "Small chips out of every edge"), T("D", "Woven", "Pairs of bricks turned against each other")], { deep: 0.14, glow: [2.4, 0.7, 0.12] }),
  B("polished_blackstone", "Polished blackstone", "Blackstone", [T("A", "Slab", "One polished slab with a cut edge"), T("B", "Gold flecks", "Flecks of gold caught in the stone"), T("C", "Veined", "Dark marble with pale veins, like a mirror"), T("D", "Inlaid", "Four tiles, each with a raised diamond")], { deep: 0.08 }),
  B("polished_blackstone_bricks", "Blackstone bricks", "Blackstone", LAY("Blackstone")),
  B("chiseled_polished_blackstone", "Chiseled blackstone", "Blackstone", [T("A", "Spiral gate", "Squares in squares"), T("B", "Mask", "Two eyes and a mouth"), T("C", "Shield", "A round shield"), T("D", "Banner", "A hanging banner")]),
  B("polished_deepslate", "Polished deepslate", "Deepslate", [T("A", "Slab", "One slab with a cut edge"), T("B", "Double edge", "A step round a smooth middle"), T("C", "Layers", "The stone's own layers, worn at different heights"), T("D", "Two courses", "Two long stones, moved over")], { deep: 0.08 }),
  B("deepslate_bricks", "Deepslate bricks", "Deepslate", LAY("Deepslate")),
  B("deepslate_tiles", "Deepslate tiles", "Deepslate", [T("A", "Four", "Four tiles, none quite level"), T("B", "Sixteen", "Sixteen small ones"), T("C", "Fine", "Sixteen tiles, finer dots"), T("D", "Split", "Each tile cut corner to corner")]),
  B("chiseled_deepslate", "Chiseled deepslate", "Deepslate", [T("A", "Maze", "A square maze"), T("B", "Tomb", "A carved door"), T("C", "Waves", "Crossing lines"), T("D", "Eye", "An open eye")]),
  B("quartz_block", "Quartz block", "Quartz", [T("A", "Plain", "Clean and bright with a fine edge"), T("B", "Framed", "A raised rim round the face"), T("C", "Marble", "Grey veins in white, polished"), T("D", "Slanted", "Slanting bands, smooth and matt by turns")], { deep: 0.06, files: ["quartz_block_side", "quartz_block_top"] }),
  B("smooth_quartz", "Smooth quartz", "Quartz", [T("A", "Satin", "A soft shine"), T("B", "Sugar", "Fine grain, no shine"), T("C", "Glass", "Nearly a mirror"), T("D", "Sparkle", "Tiny cut points that flash")], { deep: 0.03, files: ["quartz_block_bottom"] }),
  B("quartz_bricks", "Quartz bricks", "Quartz", LAY("Quartz")),
  B("chiseled_quartz_block", "Chiseled quartz", "Quartz", [T("A", "Key", "A key over three bars"), T("B", "Rings", "Rounds in rounds"), T("C", "Double key", "Two keys, mirrored"), T("D", "Star", "A chequered star")], { files: ["chiseled_quartz_block", "chiseled_quartz_block_top"] }),
  B("quartz_pillar", "Quartz pillar", "Quartz", [T("A", "Four flutes", "Four round flutes"), T("B", "Two flutes", "Two wide ones"), T("C", "Fine flutes", "Four flutes with finer dots, truly round"), T("D", "Drums", "Round drums, one on the other")], { deep: 0.16, top: "quartz_pillar_top", files: ["quartz_pillar_side", "quartz_pillar"] }),
  B("lava_still", "Lava", "Lava", [T("A", "Molten", "The game's bright lava, slowly turning"), T("B", "Crust", "Black plates drifting on fire"), T("C", "Rivers", "Fine rivers between cooling skin"), T("D", "Deep cracks", "Big slabs, deep glowing cracks")], { frames: LAVA_FRAMES, deep: 0.14, glow: [9, 3.1, 0.55] }),
];
export const kitBlock = (id: string) => KIT.find((b) => b.id === id) ?? null;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
const made = new Map<string, Pixels>();
/** One picture of a block (`frame`: lava's). Row 0 is the top. */
export function pixelsOf(id: string, take: string, frame = 0): Pixels {
  const key = `${id}/${take}/${frame}`, was = made.get(key); if (was) return was;
  const d = DRAW[id]; if (!d) throw new Error(`no block ${id}`);
  const n = N[take] ?? 16, p: Pixels = { n, colour: new Float32Array(n * n * 3), height: new Float32Array(n * n), rough: new Float32Array(n * n), metal: new Float32Array(n * n), glow: new Float32Array(n * n) };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const q = d.at(x, y, n, take, frame), pal = q.pal ?? d.pal, i = y * n + x;
    p.colour.set(rgb(pal[Math.floor(cl(q.t, 0, 0.9999) * pal.length)]!), i * 3);
    p.height[i] = Math.round(cl(q.h) * 16) / 16; p.rough[i] = cl(q.r, 0.02, 1); p.metal[i] = q.m ?? 0; p.glow[i] = cl(q.g ?? 0);
  }
  made.set(key, p); return p;
}
/** Bumps from the heights: which way each dot leans (x right, y up), softly, for views that cannot walk the heights. */
export function leanOf(p: Pixels, deep: number): Float32Array {
  const n = p.n, o = new Float32Array(n * n * 3), k = deep * n * 0.35, h = (a: number, b: number) => p.height[mod(b, n) * n + mod(a, n)]!;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (h(x - 1, y) - h(x + 1, y)) * k, dy = (h(x, y + 1) - h(x, y - 1)) * k, l = Math.hypot(dx, dy, 1); o.set([dx / l, dy / l, 1 / l], (y * n + x) * 3); }
  return o;
}
