/**
 * 🎡 PARTWHEEL (J, 13 Dec 2026): "literally stretch edges and lines … and select down to the block"; "wider the desert eagle
 * needs a wider thing and i wanted to reduce the length of the black portion running under it and round off the barrel".
 *
 * A gun is a few meshes, each many boxes. Here a mesh is taken apart into its boxes, and what he did to it (a short list of
 * steps, kept per model file) is played onto the maker's own shape, so the file itself is never changed and undo is one step
 * fewer. Pure: no page, no three.js (tests/partwheel.mjs runs it as it is). Everything is in the gun's own space: +x the
 * muzzle, +y up, z its sides.
 */
export type V3 = [number, number, number];
/** What a step is about: some meshes, or only some blocks of them. None: the whole gun. */
export type On = { m: string; b?: number[] }[];

export function partAxes(name: string) {
  const grip = /grip/i.test(name);
  return [
    { label: grip ? "Length / Height" : "Length", ax: grip ? 1 : 0, from: grip || /stock/i.test(name) ? 1 : 0 },
    { label: "Thickness", ax: 2, from: 0.5 },
    { label: grip ? "Depth" : "Height", ax: grip ? 0 : 1, from: 0.5 },
  ] as const;
}

export function workspaceAction(button: number, onGun: boolean) {
  if (button === 2) return "pan";
  if (button === 0) return onGun ? "menu" : "rotate";
  return null;
}

export type Step =
  /** Longer, taller or wider: `k` is against the maker's size; `from` is the end that stays (0 the low end, 0.5 the middle). */
  | { t: "size"; on: On; ax: 0 | 1 | 2; k: number; from: number; follow?: boolean }
  /** A face (one direction) or an edge (two) pulled; what is across from it stays. */
  | { t: "pull"; on: On; n: V3[]; by: number[] }
  /** An edge (two directions), or every edge round a face (one), taken off in stairs. */
  | { t: "round"; on: On; n: V3[]; steps: number }
  | Rig;
/** What a picked piece turns round (or slides along): `at` the point, `ax` the way, `far` degrees, or a slide in gun lengths. */
export interface Rig { t: "rig"; on: On; how: "turn" | "slide"; ax: 0 | 1 | 2; at: V3; far: number }
export interface MeshIn { name: string; pos: Float32Array; uv: Float32Array | null; index: Uint32Array }
export interface MeshOut { pos: Float32Array; uv: Float32Array | null; index: Uint32Array; /** the block of each corner */ block: Int32Array }

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const at = (p: ArrayLike<number>, i: number): V3 => [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];
export const onKey = (on: On) => on.map((x) => (x.b ? `${x.m}#${[...x.b].sort((a, b) => a - b).join(",")}` : x.m)).sort().join("+");

/* -------------------------------------------------------------------------------------------------------- its blocks */

export interface Split { block: Int32Array; count: number; /** each corner's own place (corners at one spot share it) */ weld: Int32Array }
const splits = new WeakMap<MeshIn, Split>();
/**
 * The boxes of a mesh. Triangles belong together when they use the same corners, or meet at an outward edge. Two boxes that
 * touch meet flat or inward, so they stay two, also where their corners are at the same spot.
 */
export function splitBlocks(g: MeshIn): Split {
  const had = splits.get(g);
  if (had) return had;
  const { pos, index } = g, n = pos.length / 3, tris = index.length / 3;
  let size = 0;
  for (const x of pos) size = Math.max(size, Math.abs(x));
  const grid = Math.max(1e-9, size * 2e-5), spots = new Map<string, number>(), weld = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(pos[i * 3]! / grid)},${Math.round(pos[i * 3 + 1]! / grid)},${Math.round(pos[i * 3 + 2]! / grid)}`; let w = spots.get(k); if (w === undefined) spots.set(k, (w = spots.size)); weld[i] = w; }
  const up = new Int32Array(n).map((_, i) => i);
  const root = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]!]!; i = up[i]!; } return i; };
  const join = (a: number, b: number) => { const x = root(a), y = root(b); if (x !== y) up[Math.max(x, y)] = Math.min(x, y); };
  const normal: V3[] = [], mid: V3[] = [], edges = new Map<string, number[]>();
  for (let t = 0; t < tris; t++) {
    const v = [index[t * 3]!, index[t * 3 + 1]!, index[t * 3 + 2]!] as const, [a, b, c] = [at(pos, v[0]), at(pos, v[1]), at(pos, v[2])];
    join(v[0], v[1]); join(v[1], v[2]);
    normal.push(unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]])));
    mid.push([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]);
    for (let e = 0; e < 3; e++) { const p = weld[v[e]!]!, q = weld[v[(e + 1) % 3]!]!; if (p === q) continue; const k = p < q ? `${p}_${q}` : `${q}_${p}`, l = edges.get(k); if (l) l.push(t); else edges.set(k, [t]); }
  }
  const eps = size * 1e-4, behind = (s: number, t: number) => dot(normal[s]!, mid[t]!) - dot(normal[s]!, at(pos, index[s * 3]!)) < -eps;
  for (const l of edges.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (behind(l[i]!, l[j]!) && behind(l[j]!, l[i]!)) join(index[l[i]! * 3]!, index[l[j]! * 3]!);
  const ids = new Map<number, number>(), block = new Int32Array(n);
  for (let i = 0; i < n; i++) { const r = root(i); let b = ids.get(r); if (b === undefined) ids.set(r, (b = ids.size)); block[i] = b; }
  const out = { block, count: ids.size, weld };
  splits.set(g, out);
  return out;
}

/* ------------------------------------------------------------------------------------------------ a block as a box */

type Cell = [number, number, number, number, number, number];
/** A block with six sides and eight corners, however skewed: its corners by low / high end of its three directions. */
interface Box { axes: V3[]; corner: Map<number, number>; corners: V3[]; uv: ([number, number] | undefined)[][]; flip: boolean; cells: Cell[] | null }
function boxOf(g: MeshIn, s: Split, b: number, pos: Float32Array): Box | null {
  const verts: number[] = [];
  for (let i = 0; i < s.block.length; i++) if (s.block[i] === b) verts.push(i);
  const spots = new Map<number, number>();
  for (const i of verts) if (!spots.has(s.weld[i]!)) spots.set(s.weld[i]!, i);
  if (spots.size !== 8) return null;
  const axes: V3[] = [], faces: { v: number[]; n: V3 }[] = [];
  for (let t = 0; t < g.index.length; t += 3) {
    const v = [g.index[t]!, g.index[t + 1]!, g.index[t + 2]!];
    if (s.block[v[0]!] !== b) continue;
    const [p, q, r] = [at(g.pos, v[0]!), at(g.pos, v[1]!), at(g.pos, v[2]!)], n = unit(cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]));
    faces.push({ v, n });
    if (axes.length < 3 && axes.every((a) => Math.abs(dot(a, n)) < 0.5)) axes.push(n);
  }
  if (axes.length < 3) return null;
  const mid: V3 = [0, 0, 0];
  for (const i of spots.values()) { const p = at(g.pos, i); mid[0] += p[0] / 8; mid[1] += p[1] / 8; mid[2] += p[2] / 8; }
  const corner = new Map<number, number>(), corners: V3[] = new Array<V3>(8), seen = new Set<number>(), by = new Map<number, number>();
  for (const [w, i] of spots) { const p = at(g.pos, i), d: V3 = [p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]]; const c = (dot(d, axes[0]!) > 0 ? 1 : 0) + (dot(d, axes[1]!) > 0 ? 2 : 0) + (dot(d, axes[2]!) > 0 ? 4 : 0); if (seen.has(c)) return null; seen.add(c); by.set(w, c); corners[c] = at(pos, i); }
  for (const i of verts) corner.set(i, by.get(s.weld[i]!)!);
  const uv: ([number, number] | undefined)[][] = Array.from({ length: 6 }, () => new Array(8).fill(undefined) as undefined[]);
  if (g.uv) for (const f of faces) {
    const ax = [0, 1, 2].reduce((m, a) => (Math.abs(dot(axes[a]!, f.n)) > Math.abs(dot(axes[m]!, f.n)) ? a : m), 0), side = dot(axes[ax]!, f.n) > 0 ? 1 : 0;
    for (const v of f.v) uv[ax * 2 + side]![corner.get(v)!] = [g.uv[v * 2]!, g.uv[v * 2 + 1]!];
  }
  return { axes, corner, corners, uv, flip: dot(cross(axes[0]!, axes[1]!), axes[2]!) < 0, cells: null };
}
/** A box less another, as boxes. */
function less(c: Cell, d: Cell): Cell[] {
  const lo = [0, 1, 2].map((a) => Math.max(c[a]!, d[a]!)), hi = [0, 1, 2].map((a) => Math.min(c[a + 3]!, d[a + 3]!));
  if (lo.some((x, a) => hi[a]! - x < 1e-6)) return [c];
  const out: Cell[] = [], left = [...c] as Cell;
  for (let a = 0; a < 3; a++) {
    if (lo[a]! - left[a]! > 1e-6) { const p = [...left] as Cell; p[a + 3] = lo[a]!; out.push(p); left[a] = lo[a]!; }
    if (left[a + 3]! - hi[a]! > 1e-6) { const p = [...left] as Cell; p[a] = hi[a]!; out.push(p); left[a + 3] = hi[a]!; }
  }
  return out;
}
export const MAX_STEPS = 6;
/** The stairs: how far each stair goes down one side and in from the other, both as shares of the corner taken off. */
export const stairs = (steps: number): [number, number][] => Array.from({ length: steps }, (_, i) => [(i + 1) / steps, 1 - Math.sqrt(1 - ((steps - i - 0.5) / steps) ** 2)]);

/* ------------------------------------------------------------------------------------------------------ the steps */

interface Work { g: MeshIn; s: Split; pos: Float32Array; boxes: Map<number, Box | null>; hit: boolean }
/** The model with his steps on it: only the meshes a step touched. */
export function shaped(meshes: readonly MeshIn[], steps: readonly Step[]): Map<string, MeshOut> {
  const works = new Map<string, Work>(), sized = new Map<string, number>();
  const work = (name: string) => { let w = works.get(name); if (!w) { const g = meshes.find((m) => m.name === name); if (!g) return null; w = { g, s: splitBlocks(g), pos: g.pos.slice(), boxes: new Map(), hit: false }; works.set(name, w); } return w; };
  const box = (w: Work, b: number) => { if (!w.boxes.has(b)) w.boxes.set(b, boxOf(w.g, w.s, b, w.pos)); return w.boxes.get(b)!; };
  for (const st of steps) {
    if (st.t === "rig") continue;
    const on = (st.on.length ? st.on : meshes.map((m) => ({ m: m.name }) as On[number])).flatMap((x) => { const w = work(x.m); return w ? [{ w, b: x.b ? new Set(x.b) : null }] : []; });
    const reach = (n: V3) => { let lo = Infinity, hi = -Infinity; for (const { w, b } of on) for (let i = 0; i < w.s.block.length; i++) if (!b || b.has(w.s.block[i]!)) { const d = w.pos[i * 3]! * n[0] + w.pos[i * 3 + 1]! * n[1] + w.pos[i * 3 + 2]! * n[2]; if (d < lo) lo = d; if (d > hi) hi = d; } return { lo, hi, far: Math.max(1e-9, hi - lo) }; };
    const each = (put: (p: ArrayLike<number>) => V3) => {
      for (const { w, b } of on) {
        w.hit = true;
        for (let i = 0; i < w.s.block.length; i++) if (!b || b.has(w.s.block[i]!)) w.pos.set(put(at(w.pos, i)), i * 3);
        for (const [id, bx] of w.boxes) if (bx && (!b || b.has(id))) bx.corners = bx.corners.map(put);
      }
    };
    if (st.t === "size") {
      const n: V3 = [0, 0, 0]; n[st.ax] = 1;
      const key = `${onKey(st.on)}|${st.ax}`, k = st.k / (sized.get(key) ?? 1), r = reach(n), stay = r.lo + r.far * st.from;
      sized.set(key, st.k);
      // Move connected meshes beyond the free end as rigid units. Never stretch
      // neighbours or propagate a block edit to the rest of its parent mesh.
      if (st.follow && st.from !== 0.5 && on.length && on.every(x => !x.b)) {
        const bounds = (pos: Float32Array) => {
          const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
          for (let i = 0; i < pos.length; i++) {
            const a = i % 3;
            lo[a] = Math.min(lo[a]!, pos[i]!);
            hi[a] = Math.max(hi[a]!, pos[i]!);
          }
          return { lo, hi };
        };
        const chain = on.map(({ w }) => bounds(w.pos));
        const eps = r.far * 0.02, delta = (st.from ? -1 : 1) * r.far * (k - 1);
        const candidates = meshes.flatMap(g => {
          if (on.some(x => x.w.g === g)) return [];
          const b = bounds(works.get(g.name)?.pos ?? g.pos);
          return (st.from ? b.hi[st.ax]! <= r.lo + eps : b.lo[st.ax]! >= r.hi - eps) ? [{ g, b }] : [];
        });
        for (const end of chain) {
          for (let i = candidates.length - 1; i >= 0; i--) {
            const { g, b } = candidates[i]!;
            if (!b.lo.every((min, a) => min <= end.hi[a]! + eps && b.hi[a]! >= end.lo[a]! - eps)) continue;
            chain.push(b);
            candidates.splice(i, 1);
            const w = work(g.name)!;
            w.hit = true;
            for (let j: number = st.ax; j < w.pos.length; j += 3) w.pos[j]! += delta;
            for (const bx of w.boxes.values()) if (bx) for (const p of bx.corners) p[st.ax] += delta;
          }
        }
      }
      each((p) => { const q: V3 = [p[0]!, p[1]!, p[2]!]; q[st.ax] = stay + (q[st.ax] - stay) * k; return q; });
    } else if (st.t === "pull") {
      const rs = st.n.map(reach);
      each((p) => {
        let t = 1;
        st.n.forEach((n, i) => { t *= Math.max(0, Math.min(1, (dot(p, n) - rs[i]!.lo) / rs[i]!.far)); });
        const q: V3 = [p[0]!, p[1]!, p[2]!];
        st.n.forEach((n, i) => { for (let a = 0; a < 3; a++) q[a]! += n[a]! * st.by[i]! * t; });
        return q;
      });
    } else {
      const rs = st.n.map(reach), found: { w: Work; bx: Box; off: number; sides: [number, number][] }[] = [];
      for (const { w, b } of on) for (let id = 0; id < w.s.count; id++) {
        if (b && !b.has(id)) continue;
        const bx = box(w, id);
        if (!bx) continue;
        const sides = st.n.map((n): [number, number] | null => { const ax = [0, 1, 2].find((a) => Math.abs(dot(bx.axes[a]!, n)) > 0.8); return ax === undefined ? null : [ax, dot(bx.axes[ax]!, n) > 0 ? 1 : 0]; });
        if (sides.some((x) => !x)) continue;
        /* how far this block's side is from the side of what he picked, as a share of it */
        const off = Math.max(...st.n.map((n, i) => (rs[i]!.hi - Math.max(...bx.corners.map((c) => dot(c, n)))) / rs[i]!.far));
        found.push({ w, bx, off, sides: sides as [number, number][] });
      }
      const best = Math.min(...found.map((f) => f.off));
      for (const f of found) {
        if (f.off > best + 0.04) continue;
        f.w.hit = true;
        const pairs = f.sides.length > 1 ? [[f.sides[0]!, f.sides[1]!]] : [0, 1, 2].filter((a) => a !== f.sides[0]![0]).flatMap((a) => [[f.sides[0]!, [a, 0]], [f.sides[0]!, [a, 1]]]) as [number, number][][];
        const len = (ax: number) => { const c = f.bx.corners, o = 1 << ax; return Math.hypot(c[o]![0] - c[0]![0], c[o]![1] - c[0]![1], c[o]![2] - c[0]![2]) || 1e-9; };
        const least = Math.min(...[...new Set(pairs.flat().map((p) => p![0]!))].map(len)), n = Math.max(1, Math.min(MAX_STEPS, Math.round(st.steps))), r = least * 0.075 * n;
        for (const [p, q] of pairs) for (const [down, inn] of stairs(n)) {
          const cut: Cell = [0, 0, 0, 1, 1, 1];
          const take = ([ax, side]: [number, number], share: number) => { if (side) cut[ax] = 1 - share; else cut[ax + 3] = share; };
          take(p as [number, number], (r * down) / len(p![0]!)); take(q as [number, number], (r * inn) / len(q![0]!));
          f.bx.cells = (f.bx.cells ?? [[0, 0, 0, 1, 1, 1]]).flatMap((c) => less(c, cut));
        }
      }
    }
  }
  const out = new Map<string, MeshOut>();
  for (const [name, w] of works) if (w.hit) out.set(name, build(w));
  return out;
}

/** The mesh again: blocks with stairs cut in them drawn from their boxes, the rest as they were. */
function build(w: Work): MeshOut {
  const cut = [...w.boxes].filter((x): x is [number, Box] => !!x[1]?.cells);
  if (!cut.length) return { pos: w.pos, uv: w.g.uv, index: w.g.index, block: w.s.block };
  const gone = new Set(cut.map(([b]) => b)), index: number[] = [], pos = Array.from(w.pos), uv = w.g.uv ? Array.from(w.g.uv) : null, block = Array.from(w.s.block);
  for (let t = 0; t < w.g.index.length; t += 3) if (!gone.has(w.s.block[w.g.index[t]!]!)) index.push(w.g.index[t]!, w.g.index[t + 1]!, w.g.index[t + 2]!);
  for (const [b, bx] of cut) {
    const mix = <T extends number[]>(list: (T | undefined)[], u: readonly number[], size: number) => { const r = new Array<number>(size).fill(0); for (let c = 0; c < 8; c++) { const k = (c & 1 ? u[0]! : 1 - u[0]!) * (c & 2 ? u[1]! : 1 - u[1]!) * (c & 4 ? u[2]! : 1 - u[2]!); if (k && list[c]) for (let a = 0; a < size; a++) r[a]! += list[c]![a]! * k; } return r; };
    const any = bx.uv.find((f) => f.some(Boolean))?.find(Boolean) ?? [0, 0];
    for (const c of bx.cells!) for (let ax = 0; ax < 3; ax++) for (const side of [0, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, face = bx.uv[ax * 2 + side]!, has = face.some(Boolean), first = pos.length / 3;
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
        const p = [0, 0, 0]; p[ax] = c[ax + side * 3]!; p[u] = c[u + i * 3]!; p[v] = c[v + j * 3]!;
        pos.push(...mix(bx.corners, p, 3)); block.push(b);
        /* a stair's own side wears the picture of the side it faces */
        if (uv) { const flat = [...p]; flat[ax] = side; uv.push(...(has ? mix(face, flat, 2) : any)); }
      }
      if ((side === 1) !== bx.flip) index.push(first, first + 1, first + 2, first, first + 2, first + 3); else index.push(first, first + 2, first + 1, first, first + 3, first + 2);
    }
  }
  return { pos: new Float32Array(pos), uv: uv && new Float32Array(uv), index: new Uint32Array(index), block: new Int32Array(block) };
}

/* ---------------------------------------------------------------------------------------------------- his list of steps */

/** A step put on the list. The same dial moved again is the same step; a pull, or more stairs on the same edge, too. */
export function addStep(steps: readonly Step[], s: Exclude<Step, Rig>): Step[] {
  const last = steps.at(-1), dirs = (n: V3[]) => n.map((v) => v.map((x) => x.toFixed(3)).join()).join("|");
  const same = last && last.t !== "rig" && last.t === s.t && onKey(last.on) === onKey(s.on) && (last.t === "size" ? last.ax === (s as typeof last).ax : dirs(last.n) === dirs((s as typeof last).n));
  if (!same) return [...steps, s];
  const merged = last!.t === "pull" ? { ...last!, by: last!.by.map((x, i) => x + (s as typeof last & { by: number[] }).by[i]!) } : s;
  return [...steps.slice(0, -1), merged as Step];
}
export const rigOf = (steps: readonly Step[], on: On) => steps.find((s): s is Rig => s.t === "rig" && onKey(s.on) === onKey(on)) ?? null;
/** One rig for each piece: set again, or taken off with null. */
export const setRig = (steps: readonly Step[], on: On, rig: Rig | null): Step[] => [...steps.filter((s) => s.t !== "rig" || onKey(s.on) !== onKey(on)), ...(rig ? [rig] : [])];
/**
 * The piece a block belongs to, when its mesh is many things at once (a frame is grip, guard and the black run under the
 * barrel): the blocks at its height, on its end of the gun.
 */
export function pieceOf(g: MeshIn, block: number): number[] {
  const s = splitBlocks(g), lo = Array.from({ length: s.count }, () => [Infinity, Infinity]), hi = Array.from({ length: s.count }, () => [-Infinity, -Infinity]);
  let a = Infinity, z = -Infinity;
  for (let i = 0; i < s.block.length; i++) { const b = s.block[i]!; for (const k of [0, 1]) { const v = g.pos[i * 3 + k]!; lo[b]![k] = Math.min(lo[b]![k]!, v); hi[b]![k] = Math.max(hi[b]![k]!, v); } a = Math.min(a, g.pos[i * 3]!); z = Math.max(z, g.pos[i * 3]!); }
  const mid = (b: number, k: number) => (lo[b]![k]! + hi[b]![k]!) / 2, tall = Math.max(hi[block]![1]! - lo[block]![1]!, (z - a) * 0.03), half = (a + z) / 2, front = mid(block, 0) > half;
  return lo.flatMap((_, b) => (b === block || (Math.abs(mid(b, 1) - mid(block, 1)) <= tall * 0.75 && mid(b, 0) > half === front) ? [b] : []));
}
/** How big it is now against the maker's, that way. */
export const sizeNow = (steps: readonly Step[], on: On, ax: number) => { const k = onKey(on); for (let i = steps.length - 1; i >= 0; i--) { const s = steps[i]!; if (s.t === "size" && s.ax === ax && onKey(s.on) === k) return s.k; } return 1; };
