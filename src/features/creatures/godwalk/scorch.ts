/**
 * 🌋 GODWALK (J, 13 Dec 2026: "incinerates what it walked over but also burning things like trees to ash and crimpling
 * them black and shrinking down like reverse growing stages like bamboo"): what he does to a place's blocks. Leaves,
 * plants and trunks near him catch, go black, crimple and shrink, the highest first (they grew from the ground up), and
 * leave ash; the ground he steps on glows and cools to black; houses he runs into come apart block by block. The blocks
 * really go: the place's own cells are emptied, so feet, sight and the brain know.
 */
import * as THREE from "three";
import { colourOf, isTrunk } from "../place";
import { pieceSize, type PlaceWorld } from "@/features/models/placeWorld";
import { launch, type Debris } from "./debris";

type Ref = { mesh: THREE.InstancedMesh; i: number };
type Burn = { c: number; refs: Ref[]; x: number; y: number; z: number; t: number; a: number; b: number; from: THREE.Color };
type Hot = { ref: Ref; t: number; heat: number; to: THREE.Color };
const BLACK = new THREE.Color("#120e0c"), EMBER = new THREE.Color("#ff7a1e"), LAVA = new THREE.Color("#ff5a12"), WHITE = new THREE.Color(1, 1, 1);
const FUEL = /_log$|_wood$|_stem$|planks|door|fence|cactus|hay_block|wool|composter|crafting|bookshelf|mushroom_block|ladder/;
const HOUSE = /planks|door|glass|sandstone|_slab|_stairs|_wall|fence|bell|composter|crafting|cobblestone|bricks|hay_block|wool|stripped_|terracotta|chest|lantern/;
/** Seconds to catch, to blacken, to crimple away. */
const CATCH = 0.5, CHAR = 1.3, SHRINK = 1.9;
/** Blocks burning at once, and how many house blocks come loose in one go. */
const MOST_BURNING = 2200, AT_ONCE = 70;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();

export class Scorch {
  private refs = new Map<number, Ref[]>();
  private read = new Set<string>();
  private lit: Uint8Array; private trod: Uint8Array;
  private base = new Map<number, number>();
  private burning: Burn[] = [];
  private hot: Hot[] = [];
  /** What it did so far. */
  done = { burnt: 0, scorched: 0, broken: 0 };
  onAsh: (x: number, y: number, z: number) => void = () => {};
  /** Blocks went here: whoever keeps a copy of the land reads it again. */
  onChange: (x: number, z: number) => void = () => {};
  private piece: number;
  constructor(readonly gw: PlaceWorld) { const p = gw.place; this.piece = pieceSize(p.w); this.lit = new Uint8Array(p.w * p.d); this.trod = new Uint8Array(p.w * p.d); }
  get busy() { return this.burning.length + this.hot.length > 0; }
  get burningNow() { return this.burning.length; }

  private id(i: number, j: number, k: number) { const p = this.gw.place; return (j * p.d + k) * p.w + i; }
  /** Which instance draws each block of a chunk: read once, when he first comes near. */
  private index(i: number, k: number) {
    const name = `place_chunk_${Math.floor(i / this.piece)}_${Math.floor(k / this.piece)}`;
    if (this.read.has(name)) return;
    this.read.add(name);
    const piece = this.gw.group.children.find((o) => o.name === name), p = this.gw.place, y0 = p.yOf(0);
    for (const o of piece?.children ?? []) {
      const mesh = o as THREE.InstancedMesh;
      if (!mesh.isInstancedMesh || /water/.test(mesh.name)) continue;
      const e = mesh.instanceMatrix.array;
      for (let n = 0; n < mesh.count; n++) { const c = this.id(Math.floor(e[n * 16 + 12]!) + p.ox, Math.floor(e[n * 16 + 13]! + 0.01) - y0, Math.floor(e[n * 16 + 14]!) + p.oz), l = this.refs.get(c); if (l) l.push({ mesh, i: n }); else this.refs.set(c, [{ mesh, i: n }]); }
    }
  }
  /** Pieces changed during one step: each is flagged for the card once, at its end. */
  private dirtyMatrix = new Set<THREE.InstancedMesh>();
  private dirtyColor = new Set<THREE.InstancedMesh>();
  /** With `dirty` the caller flags the pieces itself; without, they are flagged here. */
  private paint(r: Ref, c: THREE.Color, dirty?: Set<THREE.InstancedMesh>) {
    if (!r.mesh.instanceColor) { for (let n = 0; n < r.mesh.count; n++) r.mesh.setColorAt(n, WHITE); }
    r.mesh.setColorAt(r.i, c);
    if (dirty) dirty.add(r.mesh); else r.mesh.instanceColor!.needsUpdate = true;
  }
  private tint(r: Ref, out: THREE.Color) { if (r.mesh.instanceColor) r.mesh.getColorAt(r.i, out); else out.copy(WHITE); return out; }
  private drop(c: number, refs: readonly Ref[], dirty?: Set<THREE.InstancedMesh>) { M.makeScale(0, 0, 0); for (const r of refs) { r.mesh.setMatrixAt(r.i, M); if (dirty) dirty.add(r.mesh); else r.mesh.instanceMatrix.needsUpdate = true; } this.gw.place.cells[c] = 0; this.refs.delete(c); }

  /** His heat round a spot: what grows within `reach` catches; the ground within `foot` glows and goes black. */
  heat(x: number, z: number, reach: number, foot: number) {
    const p = this.gw.place, ci = Math.floor(x) + p.ox, ck = Math.floor(z) + p.oz, R = Math.ceil(reach);
    for (let dk = -R; dk <= R; dk++) for (let di = -R; di <= R; di++) {
      const i = ci + di, k = ck + dk, d = Math.hypot(di, dk);
      if (i < 0 || k < 0 || i >= p.w || k >= p.d || d > reach) continue;
      const col = k * p.w + i, near = d <= foot;
      if (this.lit[col] && (!near || this.trod[col])) continue;
      this.index(i, k);
      let g = Math.round(p.groundAt(i - p.ox + 0.5, k - p.oz + 0.5) - 1 - p.yOf(0));
      while (g > 0 && FUEL.test(p.name(i, g, k))) g--;
      if (!this.lit[col]) {
        if (this.burning.length > MOST_BURNING) continue;
        this.lit[col] = 1;
        for (let j = p.h - 1; j > g; j--) {
          const kd = p.kind(i, j, k);
          if (kd === "air" || kd === "water" || kd === "lava") continue;
          const name = p.name(i, j, k);
          if (kd === "solid" && !FUEL.test(name) && !isTrunk(name)) continue;
          if (/kelp|seagrass|coral|pickle/.test(name)) continue;
          const c = this.id(i, j, k), refs = this.refs.get(c);
          if (!refs) { p.cells[c] = 0; continue; }
          const a = Math.random(), b = Math.random();
          this.burning.push({ c, refs, x: i - p.ox + 0.5, y: p.yOf(j), z: k - p.oz + 0.5, t: -(d * 0.035 + Math.max(0, 22 - (j - g)) * 0.075 + a * 0.35), a, b, from: this.tint(refs[0]!, new THREE.Color()) });
        }
      }
      const top = this.refs.get(this.id(i, g, k))?.[0];
      if (!top || this.trod[col] || p.waterAt(i - p.ox + 0.5, k - p.oz + 0.5) !== null) { this.trod[col] = 1; continue; }
      const to = this.tint(top, new THREE.Color());
      if (near) { this.trod[col] = 1; this.hot.push({ ref: top, t: 0, heat: 1 - (d / Math.max(1, foot)) * 0.4, to: to.lerp(BLACK, 0.82 + Math.random() * 0.15) }); this.done.scorched++; }
      else { this.paint(top, to.lerp(BLACK, 0.5 * (1 - d / reach) * (0.6 + Math.random() * 0.8))); }
    }
  }

  /** Each drawn piece moves every third frame (20 times a second), in turns: sending the pieces to the card is what burning costs. */
  private frame = 0;
  private due(r: Ref) { return (r.mesh.id + this.frame) % 3 === 0; }

  step(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const stepDt = Math.min(dt, 0.1);
    this.frame++;
    let keep = 0;
    for (const b of this.burning) {
      /* Already smashed into debris: never resurrect the hidden instance slot or double-count done.burnt. */
      if (!this.refs.has(b.c)) continue;
      b.t += stepDt;
      if (b.t < 0) { this.burning[keep++] = b; continue; }
      if (b.t >= CATCH + CHAR + SHRINK) { this.drop(b.c, b.refs, this.dirtyMatrix); this.done.burnt++; this.onChange(b.x, b.z); if (b.a < 0.3) this.onAsh(b.x, b.y, b.z); continue; }
      this.burning[keep++] = b;
      if (!b.refs.some((r) => this.due(r))) continue;
      const catchK = Math.min(1, b.t / CATCH), char = Math.max(0, Math.min(1, (b.t - CATCH) / CHAR)), gone = Math.max(0, (b.t - CATCH - CHAR) / SHRINK);
      C.copy(b.from).lerp(EMBER, catchK * (0.75 + 0.25 * Math.sin(b.t * 22 + b.b * 9))).lerp(BLACK, char);
      /* it crimples as it blackens (twisted, uneven), then draws in on itself and sinks */
      const twist = char * 0.28 + gone * 0.5, s = (1 - 0.22 * char) * (1 - gone) ** 1.4;
      E.set((b.a - 0.5) * twist * 2, (b.b - 0.5) * twist * 3, (b.b - b.a) * twist * 2);
      for (const r of b.refs) {
        const mid = /plants|flowers/.test(r.mesh.name) ? 0 : 0.5;
        P.set(b.x + Math.sin(b.t * 9 + b.a * 7) * 0.05 * char, b.y + mid - gone * 0.7, b.z); V.set(s * (1 - 0.25 * char * b.a), s * (1 - 0.2 * char), s * (1 - 0.25 * char * b.b));
        r.mesh.setMatrixAt(r.i, M.compose(P, Q.setFromEuler(E), V)); this.dirtyMatrix.add(r.mesh);
        this.paint(r, C, this.dirtyColor);
      }
    }
    this.burning.length = keep;
    keep = 0;
    for (const h of this.hot) {
      h.t += stepDt;
      const k = Math.min(1, h.t / (3 + h.heat * 5));
      if (k < 1 && !this.due(h.ref)) { this.hot[keep++] = h; continue; }
      C.copy(LAVA).multiplyScalar(1 + 0.25 * Math.sin(h.t * 5 + h.ref.i)).lerp(h.to, Math.max(1 - h.heat, k ** 0.6));
      this.paint(h.ref, C, this.dirtyColor);
      if (k < 1) this.hot[keep++] = h;
    }
    this.hot.length = keep;
    for (const mesh of this.dirtyMatrix) mesh.instanceMatrix.needsUpdate = true;
    for (const mesh of this.dirtyColor) mesh.instanceColor!.needsUpdate = true;
    this.dirtyMatrix.clear(); this.dirtyColor.clear();
  }

  /** The land's own height under a column with a house on it: the lowest round it. */
  private bare(i: number, k: number): number {
    const key = k * 4096 + i; let g = this.base.get(key);
    if (g === undefined) { const p = this.gw.place, at = (a: number, b: number) => p.groundAt(a - p.ox + 0.5, b - p.oz + 0.5); g = at(i, k); for (const [a, b] of [[6, 0], [-6, 0], [0, 6], [0, -6], [5, 5], [-5, 5], [5, -5], [-5, -5]] as const) if (i + a >= 0 && k + b >= 0 && i + a < p.w && k + b < p.d) g = Math.min(g, at(i + a, k + b)); this.base.set(key, g); }
    return g;
  }
  /** Something heavy goes through: house blocks within `r` come loose and fly by how hard they were hit. */
  smash(x: number, z: number, r: number, dir: readonly [number, number], speed: number, mass: number, out: Debris): number {
    if (!Number.isFinite(r) || r <= 0 || !Number.isFinite(speed) || !Number.isFinite(mass)) return 0;
    const p = this.gw.place, ci = Math.floor(x) + p.ox, ck = Math.floor(z) + p.oz, R = Math.ceil(r), v = launch(speed, mass);
    let n = 0;
    for (let dk = -R; dk <= R && n < AT_ONCE; dk++) for (let di = -R; di <= R && n < AT_ONCE; di++) {
      const i = ci + di, k = ck + dk, d = Math.hypot(di, dk);
      if (i < 0 || k < 0 || i >= p.w || k >= p.d || d > r) continue;
      const floor = Math.round(this.bare(i, k) - p.yOf(0));
      let top = -1;
      for (let j = Math.min(p.h - 1, floor + 14); j > floor; j--) if (p.kind(i, j, k) !== "air" && HOUSE.test(p.name(i, j, k))) { top = j; break; }
      if (top < 0) continue;
      this.index(i, k);
      for (let j = top; j > floor; j--) {
        const name = p.name(i, j, k);
        if (!HOUSE.test(name)) continue;
        const c = this.id(i, j, k), refs = this.refs.get(c);
        if (refs) {
          /* away from the hit and along it; weaker further from the middle of the blow */
          const k0 = v * (1 - 0.55 * (d / Math.max(1e-6, r))) * (0.6 + Math.random() * 0.7), ax = di / Math.max(1, d), az = dk / Math.max(1, d);
          out.add(i - p.ox + 0.5, p.yOf(j), k - p.oz + 0.5, (dir[0] * 0.7 + ax * 0.6) * k0 + (Math.random() - 0.5) * 2, k0 * (0.35 + Math.random() * 0.55) + 1, (dir[1] * 0.7 + az * 0.6) * k0 + (Math.random() - 0.5) * 2, C.set(colourOf(name)).getHex());
          this.drop(c, refs); n++;
        } else p.cells[c] = 0;
      }
      this.onChange(i - p.ox + 0.5, k - p.oz + 0.5);
    }
    this.done.broken += n;
    return n;
  }
}
