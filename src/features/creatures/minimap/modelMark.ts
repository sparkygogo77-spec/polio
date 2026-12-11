/**
 * 🔷 BOXEDIT (J, 8 Dec 2026 20:21, on the row of "trex r1 t1 calm" chips: "make these icons instead different for every
 * model/ iteration on the board, single icon buttons").
 *
 * Every model in the sandbox gets its own mark: a blocky 5×5 sign (mirrored, like a mob's face), its colour from the
 * kind of creature (every T. rex take shares a colour) and its pattern from the whole name (every take and round its
 * own pattern). On one board no two marks are alike: a clash moves the later one's pattern on until it is free.
 * Pure, so `tests/boxedit.mjs` reads it in node.
 */

export interface Mark { cells: boolean[]; hue: number; kind: string; take: string }

/** A small, steady hash (FNV-1a) of some words. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** "trex_r1_t2.glb" → kind "trex", take "r1 t2"; "Croc (Purussaurus)" → kind "croc". */
export function partsOf(name: string): { kind: string; take: string } {
  const n = name.replace(/\.(glb|blend)$/i, "").replace(/\(.*?\)/g, " ").replace(/[_-]+/g, " ").trim().toLowerCase();
  const take = (n.match(/\b(r\d+|t\d+|round \d+|take \d+|v\d+)\b/g) ?? []).join(" ");
  const kind = n.replace(/\b(r\d+|t\d+|round \d+|take \d+|v\d+)\b/g, " ").replace(/\s+/g, " ").trim() || n;
  return { kind, take };
}

/** 15 bits → a 5×5 sign mirrored left to right (3 columns drawn, 2 mirrored), never empty. */
export function cellsOf(bits: number): boolean[] {
  const cells: boolean[] = [];
  for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) {
    const c = col < 3 ? col : 4 - col;
    cells.push(((bits >>> (row * 3 + c)) & 1) === 1);
  }
  if (!cells.some(Boolean)) cells[12] = true;
  return cells;
}
const key = (m: { cells: boolean[]; hue: number }) => `${Math.round(m.hue / 12)}:${m.cells.map((c) => (c ? 1 : 0)).join("")}`;

/** One mark per name, in order; no two the same on one board. */
export function marksFor(names: readonly string[]): Mark[] {
  const seen = new Set<string>();
  return names.map((name) => {
    const { kind, take } = partsOf(name);
    const hue = hash(kind) % 360;
    let h = hash(name.toLowerCase());
    let m: Mark = { cells: cellsOf(h & 0x7fff), hue, kind, take };
    for (let i = 0; seen.has(key(m)) && i < 64; i++) { h = hash(`${name}#${i}`); m = { ...m, cells: cellsOf(h & 0x7fff) }; }
    seen.add(key(m));
    return m;
  });
}
