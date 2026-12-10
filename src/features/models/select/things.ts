/**
 * 🎯 SANDSELECT (J, 10 Dec 2026: "markup in the sandbox should first start with a selection tool that lets me select
 * things and if i scroll it starts from the very smallest of whatever it is my cursor could be selecting and hovering on
 * and scrolling down makes it the bigger option, i should be able to select trees and lakes and the water beds under or
 * just most things"): what the pointer could be selecting in the sandbox's block world, smallest first.
 *
 * A ray walks the blocks (the one `World` every drawer asks, plus the generated world's trees, which it draws apart);
 * from the block it meets, `ladder` lists the things that block belongs to: the block, the patch of it, the trunk, the
 * leaves, the tree, the wood; the water, the lake's water, the lake bed under it, the lake with its bed; a plant and its
 * patch; the ground round there. Each is its blocks and its box, sorted by size (fewest blocks first).
 *
 * Import-free apart from the world's own import-free files (Node 24 runs it directly: `tests/sandselect.mjs`). No three.js.
 */
import type { World } from "../../world/world.ts";
import { CHUNK, treesOf, type Ground, type Tree } from "../../creatures/terrain.ts";

export type Cell = [number, number, number];
export type CellKind = "air" | "solid" | "log" | "leaves" | "plant" | "water" | "lava";
export type ThingKind = "block" | "patch" | "ground" | "trunk" | "leaves" | "tree" | "wood" | "plant" | "plants" | "water" | "lake" | "bed" | "lakebed";
export type Box = { min: Cell; max: Cell };
/** One thing the pointer could select: its words, its blocks (up to `CAP`), how many it has, the box round them. */
export type Thing = { key: string; kind: ThingKind; what: string; cells: Cell[]; count: number; box: Box; capped?: boolean };

/** The block world as the picker reads it. */
export interface Cells {
  at(x: number, y: number, z: number): { kind: CellKind; name: string };
  height(x: number, z: number): number;
}

/** The most blocks a thing keeps (a sea is "the sea round here"). */
export const CAP = 6000;
const fl = Math.floor;
const LOG = /(_log|_wood|_stem|hyphae|^log$)/;

/** A block's name in plain words: "minecraft:oak_log|axis=y" → "oak log". */
export function plain(name: string): string {
  return name.replace(/^minecraft:/, "").split("|")[0]!.replace(/_/g, " ").trim() || "block";
}

/** The world as cells; a generated world's trees are laid over it (its drawer grows them from `treesOf`). */
export function cellsOf(w: World, gen?: { ground: Ground; seed: number } | null): Cells {
  const trees = new Map<string, Map<string, { kind: CellKind; name: string }>>();
  /* a chunk's trees, by block */
  const chunk = (g: { ground: Ground; seed: number }, cx: number, cz: number) => {
    const k = `${cx},${cz}`;
    let m = trees.get(k);
    if (m) return m;
    m = new Map();
    const list: Tree[] = treesOf(g.ground, cx, cz, g.seed);
    for (const t of list) {
      for (const [a, b, c] of t.logs) m.set(`${a},${b},${c}`, { kind: "log", name: `${t.kind}_log` });
      for (const [a, b, c] of t.leaves) m.set(`${a},${b},${c}`, { kind: "leaves", name: `${t.kind}_leaves` });
    }
    trees.set(k, m);
    return m;
  };
  /* a tree's leaves reach two blocks past its chunk's edge: the chunks within two blocks are asked too */
  const treeAt = (x: number, y: number, z: number) => {
    if (!gen) return null;
    const at = `${x},${y},${z}`;
    const xs = new Set([fl((x - 2) / CHUNK), fl(x / CHUNK), fl((x + 2) / CHUNK)]), zs = new Set([fl((z - 2) / CHUNK), fl(z / CHUNK), fl((z + 2) / CHUNK)]);
    for (const cx of xs) for (const cz of zs) { const got = chunk(gen, cx, cz).get(at); if (got) return got; }
    return null;
  };
  return {
    at(x, y, z) {
      const fill = w.fillAt(x + 0.5, y + 0.5, z + 0.5);
      if (fill === "air") { const t = treeAt(x, y, z); if (t) return t; }
      const name = fill === "air" ? "air" : w.blockAt(x + 0.5, y + 0.5, z + 0.5);
      if (fill === "solid" && LOG.test(plain(name).replace(/ /g, "_"))) return { kind: "log", name };
      return { kind: fill as CellKind, name };
    },
    height: (x, z) => w.heightAt(x + 0.5, z + 0.5),
  };
}

export type Hit = { cell: Cell; kind: CellKind; name: string; dist: number; face: Cell; through?: { cell: Cell; dist: number } };

/**
 * Walks the ray block by block (Amanatides & Woo) until it meets something: a solid block, a log, leaves, a plant, or
 * water. Met water is kept and the walk goes on through it, so the bed under the water is known too (`through`: the
 * water the ray met first).
 */
export function march(c: Cells, o: readonly number[], d: readonly number[], max = 200): Hit | null {
  const len = Math.hypot(d[0]!, d[1]!, d[2]!) || 1;
  const dir = [d[0]! / len, d[1]! / len, d[2]! / len];
  const p = [fl(o[0]!), fl(o[1]!), fl(o[2]!)];
  const step = dir.map((v) => (v > 0 ? 1 : v < 0 ? -1 : 0));
  const tMax = dir.map((v, i) => (v > 0 ? (p[i]! + 1 - o[i]!) / v : v < 0 ? (o[i]! - p[i]!) / -v : Infinity));
  const tDelta = dir.map((v) => (v ? Math.abs(1 / v) : Infinity));
  let t = 0;
  let face: Cell = [0, 0, 0];
  let wet: { cell: Cell; dist: number } | null = null;
  const startIn = c.at(p[0]!, p[1]!, p[2]!).kind;
  /* a camera under water looks through it, so water it starts in is not a thing it meets */
  const underwater = startIn === "water";
  for (let i = 0; i < max * 3 && t <= max; i++) {
    const here = c.at(p[0]!, p[1]!, p[2]!);
    if (here.kind !== "air") {
      if (here.kind === "water" || here.kind === "lava") {
        if (!wet && !underwater) wet = { cell: [p[0]!, p[1]!, p[2]!], dist: t };
      } else if (i > 0 || !underwater) {
        const hit: Hit = { cell: [p[0]!, p[1]!, p[2]!], kind: here.kind, name: here.name, dist: t, face };
        if (wet) { hit.through = wet; }
        return hit;
      }
    }
    const a = tMax[0]! < tMax[1]! ? (tMax[0]! < tMax[2]! ? 0 : 2) : tMax[1]! < tMax[2]! ? 1 : 2;
    p[a]! += step[a]!;
    t = tMax[a]!;
    tMax[a]! += tDelta[a]!;
    face = [0, 0, 0];
    face[a] = -step[a]!;
  }
  if (wet) { const w = c.at(...wet.cell); return { cell: wet.cell, kind: w.kind, name: w.name, dist: wet.dist, face: [0, 1, 0] }; }
  return null;
}

const key = (c: Cell) => `${c[0]},${c[1]},${c[2]}`;
const N6: Cell[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const N26: Cell[] = [];
for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) if (a || b || e) N26.push([a, b, e]);

function boxOf(cells: readonly Cell[]): Box {
  const min: Cell = [Infinity, Infinity, Infinity], max: Cell = [-Infinity, -Infinity, -Infinity];
  for (const c of cells) for (let i = 0; i < 3; i++) { if (c[i]! < min[i]!) min[i] = c[i]!; if (c[i]! + 1 > max[i]!) max[i] = c[i]! + 1; }
  return { min, max };
}

/** Blocks joined to `from` (by faces, or `n` neighbours) that `ok` takes, out to `reach` blocks across, at most `cap`. */
export function flood(from: Cell, ok: (c: Cell) => boolean, reach = 64, cap = CAP, n: Cell[] = N6): { cells: Cell[]; capped: boolean } {
  const seen = new Set([key(from)]);
  const out: Cell[] = [from];
  for (let i = 0; i < out.length; i++) {
    const c = out[i]!;
    for (const d of n) {
      const q: Cell = [c[0] + d[0], c[1] + d[1], c[2] + d[2]];
      const k = key(q);
      if (seen.has(k)) continue;
      seen.add(k);
      if (Math.abs(q[0] - from[0]) > reach || Math.abs(q[2] - from[2]) > reach || Math.abs(q[1] - from[1]) > reach) continue;
      if (!ok(q)) continue;
      if (out.length >= cap) return { cells: out, capped: true };
      out.push(q);
    }
  }
  return { cells: out, capped: false };
}

const thing = (kind: ThingKind, what: string, cells: Cell[], capped = false): Thing => ({ key: `${kind}:${cells.length}:${key(cells[0]!)}`, kind, what, cells, count: cells.length, box: boxOf(cells), capped: capped || undefined });

/** A block open to the air (or water, a plant, leaves) on some side: one that can be seen. */
function seen(c: Cells, q: Cell): boolean {
  for (const d of N6) { const k = c.at(q[0] + d[0], q[1] + d[1], q[2] + d[2]).kind; if (k !== "solid" && k !== "log") return true; }
  return false;
}

type TreeCells = { logs: Cell[]; leaves: Cell[] };
/** The trees round a spot: trunks (logs joined), each leaf given to the trunk nearest it across. */
function treesNear(c: Cells, at: Cell, reach: number): TreeCells[] {
  const logs: Cell[] = [];
  const lo = at[1] - 12, hi = at[1] + 12;
  for (let x = at[0] - reach; x <= at[0] + reach; x++) for (let z = at[2] - reach; z <= at[2] + reach; z++) {
    const top = c.height(x, z);
    for (let y = Math.max(lo, top - 1); y <= Math.min(hi, top + 30); y++) if (c.at(x, y, z).kind === "log") logs.push([x, y, z]);
  }
  const owner = new Map<string, number>();
  const trunks: Cell[][] = [];
  for (const l of logs) {
    if (owner.has(key(l))) continue;
    const id = trunks.length;
    const { cells } = flood(l, (q) => c.at(...q).kind === "log", 16, 400, N26);
    for (const q of cells) owner.set(key(q), id);
    trunks.push(cells);
  }
  if (!trunks.length) return [];
  const cols = trunks.map((t) => t.map(([x, , z]) => [x, z] as const));
  const leaves: Cell[][] = trunks.map(() => []);
  const taken = new Set<string>();
  for (let id = 0; id < trunks.length; id++) {
    const start = trunks[id]!.flatMap((l) => N26.map((d) => [l[0] + d[0], l[1] + d[1], l[2] + d[2]] as Cell)).filter((q) => c.at(...q).kind === "leaves");
    for (const s of start) {
      if (taken.has(key(s))) continue;
      const { cells } = flood(s, (q) => c.at(...q).kind === "leaves" && !taken.has(key(q)), reach + 6, 3000);
      for (const q of cells) {
        let best = -1, bd = Infinity;
        for (let t = 0; t < cols.length; t++) for (const [x, z] of cols[t]!) { const dd = Math.max(Math.abs(q[0] - x), Math.abs(q[2] - z)); if (dd < bd) { bd = dd; best = t; } }
        if (best >= 0 && bd <= 6 && !taken.has(key(q))) { taken.add(key(q)); leaves[best]!.push(q); }
      }
    }
  }
  return trunks.map((logs, i) => ({ logs, leaves: leaves[i]! }));
}

/** The water the ray met, the lake (or the sea round here) it is part of, the bed under it and the two together. */
function waterThings(c: Cells, w: Cell): Thing[] {
  const kind = c.at(...w).kind;
  const { cells, capped } = flood(w, (q) => c.at(...q).kind === kind, 64, CAP);
  const lava = kind === "lava";
  const body = lava ? "lava pool" : capped ? "water round here" : cells.length < 60 ? "pond" : "lake";
  const cols = new Map<string, Cell>();
  for (const q of cells) { const k = `${q[0]},${q[2]}`; const was = cols.get(k); if (!was || q[1] < was[1]) cols.set(k, q); }
  const bed: Cell[] = [];
  for (const q of cols.values()) {
    for (let y = q[1] - 1; y > q[1] - 40; y--) { const k = c.at(q[0], y, q[2]).kind; if (k !== kind) { if (k !== "air") bed.push([q[0], y, q[2]]); break; } }
  }
  const out: Thing[] = [thing("water", lava ? "the lava here" : "the water here", [w]), thing("lake", capped || lava ? `the ${body}` : `the ${body}'s water`, cells, capped)];
  if (bed.length) {
    out.push(thing("bed", capped ? `the bed under the ${body}` : `the ${body} bed`, bed, capped));
    out.push(thing("lakebed", capped ? `the ${body} and the bed under it` : `the ${body} and its bed`, [...cells, ...bed], capped));
  }
  return out;
}

/** A solid block's ladder: the block, the patch of it that shows, the ground round there. */
function groundThings(c: Cells, b: Cell, name: string): Thing[] {
  const nm = plain(name);
  const out: Thing[] = [thing("block", `this ${nm} block`, [b])];
  const patch = flood(b, (q) => c.at(...q).name === name && seen(c, q), 8, 400);
  if (patch.cells.length > 1) out.push(thing("patch", `the patch of ${nm}`, patch.cells, patch.capped));
  const ground: Cell[] = [];
  const R = 16;
  for (let x = b[0] - R; x <= b[0] + R; x++) for (let z = b[2] - R; z <= b[2] + R; z++) {
    if ((x - b[0]) ** 2 + (z - b[2]) ** 2 > R * R) continue;
    const y = c.height(x, z) - 1;
    if (Math.abs(y - b[1]) <= 12) ground.push([x, y, z]);
  }
  if (ground.length > patch.cells.length) out.push(thing("ground", "the ground round here", ground));
  return out;
}

/**
 * Everything the pointer could be selecting at a hit, smallest first (by blocks; equal sizes keep the order made: the
 * nearer, plainer thing first). Things with the same blocks are given once.
 */
export function ladder(c: Cells, hit: Hit): Thing[] {
  const out: Thing[] = [];
  const b = hit.cell;
  if (hit.through) out.push(...waterThings(c, hit.through.cell));
  if (hit.kind === "water" || hit.kind === "lava") {
    if (!hit.through) out.push(...waterThings(c, b));
  } else if (hit.kind === "log" || hit.kind === "leaves") {
    const nm = plain(hit.name);
    out.push(thing("block", `this ${nm} block`, [b]));
    const trees = treesNear(c, b, 14);
    const mine = trees.find((t) => (hit.kind === "log" ? t.logs : t.leaves).some((q) => q[0] === b[0] && q[1] === b[1] && q[2] === b[2]));
    const sort = nm.replace(/ (log|leaves|wood|stem)$/, "");
    if (mine) {
      if (mine.logs.length > 1) out.push(thing("trunk", `the ${sort} trunk`, mine.logs));
      if (mine.leaves.length > 1) out.push(thing("leaves", `the ${sort} tree's leaves`, mine.leaves));
      out.push(thing("tree", `the ${sort} tree`, [...mine.logs, ...mine.leaves]));
      const wood = trees.filter((t) => t.logs.length && Math.max(...t.logs.map((q) => Math.max(Math.abs(q[0] - b[0]), Math.abs(q[2] - b[2])))) <= 14);
      if (wood.length > 1) out.push(thing("wood", `the wood (${wood.length} trees)`, wood.flatMap((t) => [...t.logs, ...t.leaves])));
    } else if (hit.kind === "leaves") {
      const f = flood(b, (q) => c.at(...q).kind === "leaves", 12, 2000);
      if (f.cells.length > 1) out.push(thing("leaves", `the ${sort} leaves`, f.cells, f.capped));
    }
  } else if (hit.kind === "plant") {
    const nm = plain(hit.name);
    const own = flood(b, (q) => q[0] === b[0] && q[2] === b[2] && c.at(...q).name === hit.name, 4, 8);
    out.push(thing("plant", `this ${nm}`, own.cells));
    const patch = flood(b, (q) => c.at(...q).name === hit.name, 10, 400, N26);
    if (patch.cells.length > own.cells.length) out.push(thing("plants", `the patch of ${nm}`, patch.cells, patch.capped));
    let y = b[1] - 1;
    while (y > b[1] - 4 && c.at(b[0], y, b[2]).kind === "plant") y--;
    const under = c.at(b[0], y, b[2]);
    if (under.kind === "solid") out.push(...groundThings(c, [b[0], y, b[2]], under.name));
  } else {
    out.push(...groundThings(c, b, hit.name));
    /* a bed seen from under the water: the lake over it comes with it */
    if (!hit.through) {
      const above = c.at(b[0], b[1] + 1, b[2]).kind;
      if (above === "water" || above === "lava") out.push(...waterThings(c, [b[0], b[1] + 1, b[2]]));
    }
  }
  const seenKeys = new Set<string>();
  const uniq = out.filter((t) => { const k = `${t.count}:${key(t.box.min)}:${key(t.box.max)}`; if (seenKeys.has(k)) return false; seenKeys.add(k); return true; });
  return uniq.map((t, i) => ({ t, i })).sort((p, q) => p.t.count - q.t.count || p.i - q.i).map((x) => x.t);
}

/** One thing's line for the label: "the oak tree · 58 blocks". */
export function sizeWords(t: Pick<Thing, "count" | "capped">): string {
  return `${t.capped ? `${t.count}+` : t.count} block${t.count === 1 ? "" : "s"}`;
}
