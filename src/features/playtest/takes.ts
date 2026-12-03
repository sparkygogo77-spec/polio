/**
 * 🧪 SANDBOX (J, 29 Nov 2026: "i would want these things or models immediately put for use in my sandbox that i play in
 * to test with a checkmark for everything i havent tested yet"). Every take in the Lanterns library is a case to try in
 * Play: situational variants (webswing Z1 high anchor / Z2 level / Z3 low wall) are listed side by side, never a choice.
 * A tick per take for "tested", unticked by default, kept in this browser. No three.js and no React here (Node tests).
 */
export type TakeFile = { name: string; path: string; ext: "blend" | "glb"; at: number };
export type Take = { id: string; name: string; path: string; glb: string | null; at: number };
export type TakeSeries = { name: string; takes: Take[] };

const TICKS = "polio.playtest.tested.v1";

/**
 * 🎞 ANIMAUDIT (3 Dec 2026): which of a file's clips play together in Play's block world. A take is one scene cut into
 * a clip per part, each keying its own nodes: all of them. A creature file is many clips over the same nodes (idle,
 * walk, bite, death …): one only (its idle or rest, else its first), since every clip at once is a blend of every pose.
 */
export function takeClipsToPlay(clips: readonly { name: string; nodes: readonly string[] }[]): string[] {
  if (clips.length < 2) return clips.map((c) => c.name);
  const sets = clips.map((c) => new Set(c.nodes));
  let shared = 0, pairs = 0;
  for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) {
    const a = sets[i]!, b = sets[j]!, small = a.size <= b.size ? a : b, big = small === a ? b : a;
    if (!small.size) continue;
    let n = 0;
    for (const k of small) if (big.has(k)) n++;
    pairs++;
    if (n / small.size > 0.5) shared++;
  }
  if (!pairs || shared / pairs < 0.5) return clips.map((c) => c.name);
  /* overlays (two or three parts keyed) are never the one clip */
  const most = Math.max(...sets.map((s) => s.size));
  const whole = clips.filter((_, i) => sets[i]!.size >= most * 0.3);
  const one = whole.find((c) => /idle|rest|stand|breath|hover|float/i.test(c.name)) ?? whole[0] ?? clips[0]!;
  return [one.name];
}

/** The series a take belongs to: its folder plus its name without the last variant part (webswing_z_z1 → webswing_z). */
export function seriesOf(path: string, name: string): string {
  const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "loose";
  const base = name.replace(/_(?:[a-z]?\d+[a-z]?\d*|[a-z])$/i, "");
  return `${dir}/${base || name}`;
}

/** One take per model (its .glb when there is one, else its .blend), grouped into series, newest series first. */
export function takesOf(files: readonly TakeFile[]): TakeSeries[] {
  const by = new Map<string, Take>();
  for (const f of files) {
    const id = `${f.path.slice(0, f.path.lastIndexOf("/") + 1)}${f.name}`.toLowerCase();
    const was = by.get(id);
    const glb = f.ext === "glb" ? f.path : was?.glb ?? null;
    by.set(id, { id, name: f.name, path: glb ?? was?.path ?? f.path, glb, at: Math.max(f.at, was?.at ?? 0) });
  }
  const series = new Map<string, Take[]>();
  for (const t of by.values()) { const s = seriesOf(t.path, t.name); (series.get(s) ?? series.set(s, []).get(s)!).push(t); }
  return [...series.entries()]
    .map(([name, takes]) => ({ name, takes: takes.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) }))
    .sort((a, b) => Math.max(...b.takes.map((t) => t.at)) - Math.max(...a.takes.map((t) => t.at)));
}

export function testedTakes(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(TICKS) ?? "[]") as string[]); } catch { return new Set(); }
}
export function tickTake(id: string, on: boolean): Set<string> {
  const s = testedTakes();
  if (on) s.add(id); else s.delete(id);
  try { localStorage.setItem(TICKS, JSON.stringify([...s])); } catch { /* private window */ }
  return s;
}
/** The next take not yet ticked, after `from` (round the list), for "Next untested". */
export function nextUntested(series: readonly TakeSeries[], tested: ReadonlySet<string>, from: string | null): Take | null {
  const all = series.flatMap((s) => s.takes).filter((t) => t.glb);
  const i = from ? all.findIndex((t) => t.id === from) : -1;
  for (let k = 1; k <= all.length; k++) { const t = all[(i + k) % all.length]!; if (!tested.has(t.id)) return t; }
  return null;
}

/** A set's still parts become blocks you stand on: each box rounded out to whole blocks; parts too big to be a block set (a planet) stay looks only. */
export type SetBox = { min: [number, number, number]; max: [number, number, number] };
export function blocksOf(boxes: readonly SetBox[], most = 96): SetBox[] {
  const out: SetBox[] = [];
  for (const b of boxes) {
    const min = b.min.map((v) => Math.floor(v + 1e-3)) as SetBox["min"], max = b.max.map((v) => Math.ceil(v - 1e-3)) as SetBox["max"];
    if (max.some((v, i) => v - min[i]! > most || v - min[i]! < 1)) continue;
    out.push({ min, max });
  }
  return out;
}

/**
 * 🎮 PLAYTAKE (J, 29 Nov 2026, spider_grid_g1: "i started this model stuck in the wall"): a still part that is not one
 * plain box (a cave: walls, floor and roof in one mesh) became one solid box of blocks, so J stood inside rock. Its
 * blocks now are the ones it really fills: up each column of blocks a line is cast through the mesh's triangles (world
 * space, 9 numbers each), and the blocks between an entry and an exit are solid. Runs along x are joined, then equal
 * runs along z, so a cave is a few hundred boxes, not thousands. Null when the part is too big to fill (a planet).
 */
export function filledBlocks(tris: Float32Array, most = 128): SetBox[] | null {
  const n = tris.length / 9;
  if (!n) return [];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < n * 3; i++) { const x = tris[i * 3]!, z = tris[i * 3 + 2]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const cx0 = Math.floor(x0 + 1e-3), cx1 = Math.ceil(x1 - 1e-3), cz0 = Math.floor(z0 + 1e-3), cz1 = Math.ceil(z1 - 1e-3);
  const w = cx1 - cx0, d = cz1 - cz0;
  if (w <= 0 || d <= 0 || w > most || d > most) return null;
  /* Which triangles reach over each column. */
  const cols: number[][] = Array.from({ length: w * d }, () => []);
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const ax = Math.min(tris[o]!, tris[o + 3]!, tris[o + 6]!), bx = Math.max(tris[o]!, tris[o + 3]!, tris[o + 6]!);
    const az = Math.min(tris[o + 2]!, tris[o + 5]!, tris[o + 8]!), bz = Math.max(tris[o + 2]!, tris[o + 5]!, tris[o + 8]!);
    for (let x = Math.max(cx0, Math.floor(ax - 0.5)); x <= Math.min(cx1 - 1, Math.ceil(bx - 0.5)); x++)
      for (let z = Math.max(cz0, Math.floor(az - 0.5)); z <= Math.min(cz1 - 1, Math.ceil(bz - 0.5)); z++) cols[(x - cx0) * d + (z - cz0)]!.push(t);
  }
  /* Solid cells per column, as [y from, y to) runs. */
  const runs = new Map<string, number[]>();
  for (let x = cx0; x < cx1; x++) for (let z = cz0; z < cz1; z++) {
    const px = x + 0.5, pz = z + 0.5, ys: number[] = [];
    for (const t of cols[(x - cx0) * d + (z - cz0)]!) {
      const o = t * 9;
      const ax = tris[o]!, az = tris[o + 2]!, bx = tris[o + 3]!, bz = tris[o + 5]!, qx = tris[o + 6]!, qz = tris[o + 8]!;
      const den = (bz - qz) * (ax - qx) + (qx - bx) * (az - qz);
      if (Math.abs(den) < 1e-12) continue;
      const u = ((bz - qz) * (px - qx) + (qx - bx) * (pz - qz)) / den, v = ((qz - az) * (px - qx) + (ax - qx) * (pz - qz)) / den, k = 1 - u - v;
      if (u < -1e-9 || v < -1e-9 || k < -1e-9) continue;
      ys.push(u * tris[o + 1]! + v * tris[o + 4]! + k * tris[o + 7]!);
    }
    ys.sort((a, b) => a - b);
    const hits = ys.filter((y, i) => i === 0 || y - ys[i - 1]! > 1e-4);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      const lo = Math.round(hits[i]!), hi = Math.round(hits[i + 1]!);
      for (let y = lo; y < hi; y++) { const key = `${y},${z}`; (runs.get(key) ?? runs.set(key, []).get(key)!).push(x); }
    }
  }
  /* Join along x, then equal runs along z. */
  const rows = new Map<string, SetBox>();
  /* In z order, so a run can join the one just before it. */
  for (const [key, xs] of [...runs].sort((a, b) => Number(a[0].split(",")[1]) - Number(b[0].split(",")[1]))) {
    const [y, z] = key.split(",").map(Number) as [number, number];
    xs.sort((a, b) => a - b);
    let s = xs[0]!;
    for (let i = 1; i <= xs.length; i++) {
      if (i < xs.length && xs[i] === xs[i - 1]! + 1) continue;
      const e = xs[i - 1]! + 1;
      const was = rows.get(`${y},${z - 1},${s},${e}`);
      const box: SetBox = was ? { min: was.min, max: [e, y + 1, z + 1] } : { min: [s, y, z], max: [e, y + 1, z + 1] };
      if (was) rows.delete(`${y},${z - 1},${s},${e}`);
      rows.set(`${y},${z},${s},${e}`, box);
      if (i < xs.length) s = xs[i]!;
    }
  }
  return [...rows.values()];
}
