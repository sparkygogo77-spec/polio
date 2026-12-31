import { craterPlan, type Crater, type Cell } from "./craterSim.ts";
/**
 * ✋ PLAYHAND (J, 3 Dec 2026: "I alsoshould be able to hit and swing my hand in every way and break the blocks normally
 * and place some if i have an item that can be placed!"): breaking and placing blocks in the sandbox's world.
 *
 * The world's own drawing is not changed (🌿 SHADELOOK owns it): the blocks you can reach are read from what is drawn
 * (each instanced block, log, leaf and plant near you, found by its place), a broken one is hidden where it is drawn,
 * what was under it is drawn by this layer when the world had not drawn it, and placed blocks are this layer's own.
 * The World the player walks on gets the edits (`world()`), so you fall into a hole you dug and stand on a block you
 * placed.
 */
import * as THREE from "three";
import type { World } from "../world/world.ts";
import { breakSeconds, crackStage, rayBlocks } from "./hand.ts";
import type { HeldItem } from "./hotbar.ts";
import type { createDefenseBuild, DefenseBlock } from "./defenseBuild.ts";

const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
type Drawn = { mesh: THREE.InstancedMesh; i: number; kind: string; colour: THREE.Color };
type Own = { x: number; y: number; z: number; kind: string; colour: string; top?: string; placed: boolean };
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const TMP_MAT = new THREE.Matrix4();
const TMP_COL = new THREE.Color();
const TMP_AT = new THREE.Vector3();
const TMP_TO = new THREE.Vector3();
/** The game's reach: 4.5 blocks in survival (5 in creative). */
export const REACH = 4.5;

/** The ten crack pictures, drawn once: lines that grow from the middle, as the game's destroy stages. */
let cracks: THREE.Texture[] | null = null;
function crackTextures(): THREE.Texture[] {
  if (cracks) return cracks;
  cracks = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lines: [number, number, number, number][] = [];
  let ends: [number, number][] = [[8, 8], [8, 8], [8, 8]];
  for (let s = 0; s < 10; s++) {
    const next: [number, number][] = [];
    for (const [x, y] of ends) {
      for (let b = 0; b < (s < 3 ? 2 : 1); b++) {
        const nx = Math.max(0, Math.min(16, x + Math.round((rnd() - 0.5) * 6))), ny = Math.max(0, Math.min(16, y + Math.round((rnd() - 0.5) * 6)));
        lines.push([x, y, nx, ny]); next.push([nx, ny]);
      }
    }
    ends = next.slice(0, 10);
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const g = c.getContext("2d")!;
    g.strokeStyle = "rgba(0,0,0,.8)"; g.lineWidth = 1;
    for (const [a, b, d, e] of lines) { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
    cracks.push(t);
  }
  return cracks;
}

export type Target = { at: [number, number, number]; face: [number, number, number]; dist: number; kind: string };

/** One shared mesh shape. A jagged raised lip steps down to a black floor just above the face. */
export function craterGeometry() {
  const positions: number[] = [], colours: number[] = [];
  const cell = new THREE.BoxGeometry().toNonIndexed();
  const points = cell.getAttribute("position");
  for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) {
    const r = x * x + y * y;
    if (r > 11) continue;
    const height = r < 4 ? .002 : r < 7 ? .009 : .014 + .003 * ((x + y + 6) % 3);
    const c = new THREE.Color(r < 4 ? 0x080706 : r < 7 ? 0x27201c : y > 0 ? 0x574d43 : 0x796957);
    for (let i = 0; i < points.count; i++) {
      positions.push((x + points.getX(i)) * .016, (y + points.getY(i)) * .016, (points.getZ(i) + .5) * height);
      colours.push(c.r, c.g, c.b);
    }
  }
  cell.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  return geo;
}

export class BlockEdits {
  defenseBudget?: ReturnType<typeof createDefenseBuild>;
  private defenses = new WeakMap<Own, DefenseBlock>();

  setDefenseBudget(b?: ReturnType<typeof createDefenseBuild>) {
    if (this.defenseBudget === b) return;
    this.defenseBudget = b;
    // Only placements paid for by this supply can replenish it.
    this.defenses = new WeakMap();
  }

  readonly group = new THREE.Group();
  /** Blocks broken (hidden or never drawn). */
  readonly broken = new Set<string>();
  /** Blocks this layer draws: placed ones and ones uncovered under a broken block. */
  readonly own = new Map<string, Own>();
  /** Columns touched by breaks, placements, or block models (`"bx,bz"`), plus monotonically increasing edit counter. */
  private editedCols = new Set<string>();
  private colTop = new Map<string, number>();
  editVersion = 0;
  private drawn = new Map<string, Drawn>();
  private plants = new Map<string, Drawn[]>();
  private indexed = new Set<THREE.Object3D>();
  private ownMesh: THREE.InstancedMesh | null = null;
  private crack: THREE.Mesh;
  private outline: THREE.LineSegments;
  private drops: { mesh: THREE.Mesh; t: number; v: THREE.Vector3 }[] = [];
  /** Breaking now: which block, for how long. */
  breaking: { k: string; t: number; total: number } | null = null;
  /** 💍 ITEMFIX: cells a block model of the sandbox fills (gold_block_A): solid like a placed block, drawn by the model. */
  readonly models = new Set<string>();
  /** 💍 ITEMFIX: the sandbox's block models now (lowest corners). */
  setModels(cells: readonly (readonly [number, number, number])[]) {
    const next = new Set<string>();
    for (const [x, y, z] of cells) if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) next.add(key(x, y, z));
    if (next.size === this.models.size && [...next].every(k => this.models.has(k))) return;
    this.models.clear();
    for (const k of next) this.models.add(k);
    this.rebuildColIndex();
  }
  /** Counts kept (tests read them). */
  stats = { broken: 0, placed: 0, picked: 0 };
  private dirtyOwn = false;
  private lastOwnDraw = 0;
  private urgentOwn = false;

  constructor() {
    this.group.name = "play_blocks";
    const crackMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.crack = new THREE.Mesh(new THREE.BoxGeometry(1.004, 1.004, 1.004), crackMat);
    this.crack.visible = false; this.crack.name = "play_crack";
    this.outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
    this.outline.visible = false; this.outline.name = "play_outline";
    this.group.add(this.crack, this.outline);
  }

  /** Reads what the world draws near a spot (once per chunk or piece). `root`: the world's group. */
  index(root: THREE.Object3D | null, near: THREE.Vector3) {
    if (!root) return;
    /* The world rebuilt a piece (it went further out and back): read again. */
    for (const p of this.indexed) if (!p.parent) { this.forget(); break; }
    for (const piece of root.children) {
      if (this.indexed.has(piece)) continue;
      const m = /^gen_chunk_(-?\d+)_(-?\d+)$/.exec(piece.name);
      if (m) {
        const cx = Number(m[1]) * 32, cz = Number(m[2]) * 32;
        if (near.x < cx - 8 || near.x > cx + 40 || near.z < cz - 8 || near.z > cz + 40) continue;
      }
      this.indexed.add(piece);
      piece.traverse((o) => {
        const im = o as THREE.InstancedMesh;
        if (!im.isInstancedMesh || /water/.test(im.name)) return;
        const plant = /plant|flower/i.test(im.name);
        const kind = KIND_OF[im.name] ?? im.name, e = TMP_MAT.elements;
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, TMP_MAT);
          /* hidden: a broken block, or a plant that went with one */
          if (e[0] === 0 && e[5] === 0 && e[10] === 0) continue;
          TMP_AT.setFromMatrixPosition(TMP_MAT);
          const k = key(Math.floor(TMP_AT.x), Math.floor(plant ? TMP_AT.y + 0.01 : TMP_AT.y), Math.floor(TMP_AT.z));
          if (!plant && this.broken.has(k)) { im.setMatrixAt(i, HIDDEN); im.instanceMatrix.needsUpdate = true; continue; }
          const colour = new THREE.Color(1, 1, 1);
          if (im.instanceColor) im.getColorAt(i, colour);
          const d: Drawn = { mesh: im, i, kind, colour };
          if (plant) { const l = this.plants.get(k) ?? []; l.push(d); this.plants.set(k, l); }
          else this.drawn.set(k, d);
        }
      });
    }
  }
  /** Forget what was read (the world was rebuilt). */
  forget() { this.indexed.clear(); this.drawn.clear(); this.plants.clear(); }

  /** Solid here, edits counted: placed, or drawn / in the ground and not broken. */
  solid(base: Pick<World, "solid">, x: number, y: number, z: number): boolean {
    const k = key(x, y, z);
    if (this.own.has(k) || this.models.has(k)) return true;
    if (this.broken.has(k)) return false;
    return this.drawn.has(k) || base.solid(x + 0.5, y + 0.5, z + 0.5);
  }
  /** 💥 BLAST96: the kind of block here (placed, drawn or in the ground), for what a round or a blast does to it. */
  kindOf(base: Pick<World, "blockAt">, x: number, y: number, z: number): string { return this.kindAt(base, x, y, z); }
  private kindAt(base: Pick<World, "blockAt">, x: number, y: number, z: number): string {
    const k = key(x, y, z), o = this.own.get(k);
    if (o) return o.kind;
    const d = this.drawn.get(k);
    if (d && d.kind !== "block") return d.kind;
    try { return base.blockAt(x + 0.5, y + 0.5, z + 0.5); } catch { return "stone"; }
  }

  /** Surface height at (x, z) including dug craters, placed blocks and block models. Fast O(1) pass-through for untouched columns. */
  heightAt(base: Pick<World, "solid" | "heightAt">, x: number, z: number, fallback?: number): number {
    const h = fallback ?? base.heightAt(x, z);
    if (!this.broken.size && !this.own.size && !this.models.size) return h;
    const bx = Math.floor(x), bz = Math.floor(z), ck = `${bx},${bz}`;
    if (!this.editedCols.has(ck)) return h;
    const placedTop = this.colTop.get(ck);
    const baseTop = Number.isFinite(h) ? Math.floor(h + 0.55) : 0;
    const top = placedTop !== undefined ? Math.max(baseTop, placedTop + 1) : baseTop;
    for (let y = top; y > top - 48; y--) if (this.solid(base, bx, y - 1, bz)) return y;
    return Number.isFinite(h) ? h - 48 : h;
  }

  /** Rebuilds the column edit index after bulk restores (e.g. resetTerrain). */
  private rebuildColIndex() {
    this.editedCols.clear();
    this.colTop.clear();
    for (const k of this.broken) {
      const [bx, , bz] = k.split(",");
      this.editedCols.add(`${bx},${bz}`);
    }
    for (const o of this.own.values()) {
      if (!o.placed) continue;
      const ck = `${o.x},${o.z}`;
      this.editedCols.add(ck);
      this.colTop.set(ck, Math.max(this.colTop.get(ck) ?? -Infinity, o.y));
    }
    for (const k of this.models) {
      const [bx, by, bz] = k.split(",").map(Number);
      const ck = `${bx},${bz}`;
      this.editedCols.add(ck);
      this.colTop.set(ck, Math.max(this.colTop.get(ck) ?? -Infinity, by!));
    }
    this.editVersion++;
  }

  /** The World with the edits: the ground under you counts holes dug and blocks placed (`feet`: your feet's height). */
  world(base: World, feet: () => number): World {
    if (!this.broken.size && !this.own.size && !this.models.size) return base;
    const solid = (x: number, y: number, z: number) => this.solid(base, Math.floor(x), Math.floor(y), Math.floor(z));
    /* 🎭 DOOMBEAM: built on the world (not a copy of it): the sandbox's world with the villager's house is itself built on the
       generated one, and a copy dropped everything it inherits (waterAt, nearestDry …: "world.waterAt is not a function") */
    return Object.assign(Object.create(base) as World, {
      solid,
      heightAt: (x: number, z: number) => {
        const bx = Math.floor(x), bz = Math.floor(z), h = base.heightAt(x, z);
        const top = Math.floor(Math.max(Number.isFinite(h) ? h : 0, feet()) + 0.55);
        for (let y = top; y > top - 48; y--) if (this.solid(base, bx, y - 1, bz)) return y;
        return Number.isFinite(h) ? h - 48 : h;
      },
    });
  }
  /** A placed block in the way of a body at (x, feet..feet+1.8, z), radius 0.3. */
  blocks(x: number, feet: number, z: number): boolean {
    if (!this.own.size && !this.models.size) return false;
    for (const dx of [-0.3, 0.3]) for (const dz of [-0.3, 0.3]) for (const dy of [0.05, 0.9, 1.75]) {
      const k = key(Math.floor(x + dx), Math.floor(feet + dy), Math.floor(z + dz));
      if (this.own.get(k) || this.models.has(k)) return true;
    }
    return false;
  }

  /** The block you look at (within reach), or a plant in front of it. */
  target(base: World, eye: THREE.Vector3, dir: THREE.Vector3, reach = REACH): Target | null {
    const hit = rayBlocks([eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], reach, (x, y, z) => this.solid(base, x, y, z) || (this.plants.has(key(x, y, z)) && !this.broken.has(key(x, y, z))));
    if (!hit) return null;
    const [x, y, z] = hit.at;
    const plant = !this.solid(base, x, y, z);
    return { ...hit, kind: plant ? "plant" : this.kindAt(base, x, y, z) };
  }

  /** Shows the outline on the block looked at. */
  show(t: Target | null) {
    this.outline.visible = !!t;
    if (t) this.outline.position.set(t.at[0] + 0.5, t.at[1] + 0.5, t.at[2] + 0.5);
  }

  /** Holding the button on `t` for `dt` more seconds. Returns true when it broke. */
  dig(base: World, t: Target | null, dt: number): boolean {
    if (!t) { this.stopDig(); return false; }
    const k = key(...t.at);
    if (!this.breaking || this.breaking.k !== k) this.breaking = { k, t: 0, total: t.kind === "plant" ? 0 : breakSeconds(t.kind) };
    this.breaking.t += dt;
    const done = this.breaking.t >= this.breaking.total;
    if (!done) {
      const tex = crackTextures()[crackStage(this.breaking.t, this.breaking.total)]!;
      const m = this.crack.material as THREE.MeshBasicMaterial;
      if (m.map !== tex) { m.map = tex; m.needsUpdate = true; }
      this.crack.position.set(t.at[0] + 0.5, t.at[1] + 0.5, t.at[2] + 0.5);
      this.crack.visible = true;
      return false;
    }
    this.breakAt(base, t.at, t.kind);
    this.stopDig();
    return true;
  }
  stopDig() { this.breaking = null; this.crack.visible = false; }

  /** 🎭 DOOMBEAM: the colour a block shows (what the world drew there, or what this layer draws). */
  colourAt(base: Pick<World, "blockAt">, x: number, y: number, z: number): THREE.Color {
    const k = key(x, y, z), o = this.own.get(k), d = this.drawn.get(k);
    if (o) return new THREE.Color(o.top ?? o.colour);
    if (d) return d.colour.clone();
    return new THREE.Color(KIND_COLOUR[this.kindAt(base, x, y, z)] ?? "#7a7a7a");
  }

  /** Radius in cells, up to 33 blocks for an entire shot. Model props are owned by the scene. */
  carve(base: World, centre: Target["at"], radius: number) {
    const cells: Target["at"][] = [];
    const r = Math.min(2, Math.floor(radius));
    if (!(r > 0)) return cells;
    for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) {
      if (x*x + y*y + z*z > r*r) continue;
      cells.push([centre[0] + x, centre[1] + y, centre[2] + z]);
    }
    return this.carveCells(base, cells);
  }

  private craterUndo: (() => void)[] = [];

  resetTerrain() {
    for (const undo of this.craterUndo.reverse()) undo();
    this.craterUndo.length = 0;
    this.rebuildColIndex();
    this.drawOwn();
  }

  /** Another world is under you: every block placed or broken here, and every drop, belonged to the old one. */
  clearAll() {
    this.resetTerrain();
    this.own.clear();
    this.broken.clear();
    this.rebuildColIndex();
    this.defenses = new WeakMap();
    for (const d of this.drops) { d.mesh.removeFromParent(); d.mesh.geometry.dispose(); (d.mesh.material as THREE.Material).dispose(); }
    this.drops.length = 0;
    this.forget();
    this.stopDig();
    this.show(null);
    this.drawOwn();
  }

  dropCrater(base: World, centre: Cell, options: Crater) {
    const { cells, floor } = craterPlan(centre, options);
    const before = new Map(this.own);
    const restore: (() => void)[] = [];
    const seen = new Set<string>();
    const snapshot = (d: Drawn) => {
      const matrix = new THREE.Matrix4();
      d.mesh.getMatrixAt(d.i, matrix);
      restore.push(() => { d.mesh.setMatrixAt(d.i, matrix); d.mesh.instanceMatrix.needsUpdate = true; });
    };
    for (const [x,y,z] of [...cells, ...floor.map(f => f.at)]) {
      const k = key(x,y,z), pk = key(x,y+1,z);
      if (seen.has(k)) continue;
      seen.add(k);
      const draw = this.drawn.get(k), plants = this.plants.get(pk);
      if (draw) { snapshot(draw); restore.push(() => this.drawn.set(k, draw)); }
      if (plants) { plants.forEach(snapshot); restore.push(() => this.plants.set(pk, plants)); }
    }
    const removed = this.carveCells(base, cells);
    if (!removed.length) return 0;
    for (const {at, kind, colour} of floor) {
      const [x,y,z] = at, k = key(...at);
      if (!this.solid(base,...at) || this.models.has(k) || this.own.get(k)?.placed) continue;
      const draw = this.drawn.get(k);
      if (draw) {
        draw.mesh.setMatrixAt(draw.i, HIDDEN);
        draw.mesh.instanceMatrix.needsUpdate = true;
        this.drawn.delete(k);
      }
      this.own.set(k, {x,y,z,kind,colour,placed:false});
    }
    for (const [k,v] of this.own) if (before.get(k) !== v)
      restore.push(() => { if (this.own.get(k) === v) this.own.delete(k); });
    for (const [k,v] of before) if (this.own.get(k) !== v) restore.push(() => this.own.set(k,v));
    for (let i = 0; i < Math.min(options.debris, removed.length); i++) {
      const [x,y,z] = centre, a = i * 2.4;
      this.drop(new THREE.Vector3(x+.5,y+1.2,z+.5), new THREE.Color(i%2 ? "#895b38" : "#807b77"));
      const shard = this.drops.at(-1)!;
      shard.mesh.scale.set(.55,1.4,.8);
      shard.v.set(Math.cos(a)*options.radius, 4+i%6, Math.sin(a)*options.radius);
      restore.push(() => {
        const index = this.drops.indexOf(shard);
        if (index < 0) return;
        this.drops.splice(index,1);
        shard.mesh.removeFromParent();
        shard.mesh.geometry.dispose();
        (shard.mesh.material as THREE.Material).dispose();
      });
    }
    this.craterUndo.push(() => {
      for (const at of removed) this.broken.delete(key(...at));
      for (const fn of restore) fn();
    });
    this.drawOwn();
    return removed.length;
  }

  /** Quietly clear just the supplied cells. Recheck solidity when a timed landing reaches each block. */
  carveCells(base: World, cells: readonly (Target["at"] | { at: Target["at"] })[]) {
    const removed: Target["at"][] = [];
    for (const cell of cells) {
      const at = Array.isArray(cell) ? cell : cell.at;
      if (this.models.has(key(...at)) || !this.solid(base, ...at)) continue;
      this.breakAt(base, at, "block", true);
      removed.push(at);
    }
    return removed;
  }

  /** Breaks a block now: hidden where drawn, the ones round it drawn when the world had not, a drop pops out
   * (`quiet`: no drop; 🎭 DOOMBEAM breaks hundreds and throws its own pieces). */
  breakAt(base: World, at: [number, number, number], kind = "block", quiet = false) {
    const [x, y, z] = at, k = key(x, y, z);
    const colour = new THREE.Color("#7d7d7d");
    const hidePlants = (pk: string) => { for (const d of this.plants.get(pk) ?? []) { d.mesh.setMatrixAt(d.i, HIDDEN); d.mesh.instanceMatrix.needsUpdate = true; } this.plants.delete(pk); };
    if (kind === "plant") { hidePlants(k); this.stats.broken++; return; }
    const o = this.own.get(k), d = this.drawn.get(k);
    if (o) {
      const block = this.defenses.get(o);
      if (block) {
        this.defenseBudget?.refund(block);
        this.defenses.delete(o);
      }
      colour.set(o.top ?? o.colour); this.own.delete(k); this.dirtyOwn = true;
    }
    if (d) { colour.copy(d.colour); d.mesh.setMatrixAt(d.i, HIDDEN); d.mesh.instanceMatrix.needsUpdate = true; this.drawn.delete(k); }
    this.broken.add(k);
    if (o?.placed && this.colTop.get(`${x},${z}`) === y) this.rebuildColIndex();
    this.editedCols.add(`${x},${z}`);
    this.editVersion++;
    /* A plant standing on it goes too. */
    hidePlants(key(x, y + 1, z));
    /* Uncover: a solid neighbour the world does not draw is drawn here. */
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
      const nx = x + dx, ny = y + dy, nz = z + dz, nk = key(nx, ny, nz);
      if (this.own.has(nk) || this.drawn.has(nk) || this.broken.has(nk)) continue;
      if (!base.solid(nx + 0.5, ny + 0.5, nz + 0.5)) continue;
      const kind2 = this.kindAt(base, nx, ny, nz);
      this.own.set(nk, { x: nx, y: ny, z: nz, kind: kind2, colour: KIND_COLOUR[kind2] ?? "#7a5636", placed: false });
      this.dirtyOwn = true;
    }
    this.stats.broken++;
    if (!quiet) this.drop(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), colour);
  }

  /** Places the held block against the face looked at (not inside you). Returns true when placed. */
  place(t: Target | null, item: HeldItem, body: { x: number; feet: number; z: number }): boolean {
    if (!t || item.kind !== "block" || t.kind === "plant") return false;
    const at: [number, number, number] = [t.at[0] + t.face[0], t.at[1] + t.face[1], t.at[2] + t.face[2]];
    if (at[0] + 1 > body.x - 0.3 && at[0] < body.x + 0.3 && at[2] + 1 > body.z - 0.3 && at[2] < body.z + 0.3 && at[1] + 1 > body.feet && at[1] < body.feet + 1.8) return false;
    const k = key(...at);
    const placed = { x: at[0], y: at[1], z: at[2], kind: item.id, colour: item.colour ?? "#888", top: item.top, placed: true };
    const b = this.defenseBudget;
    if (b) {
      const block = item.id as DefenseBlock;
      if (this.own.has(k) || this.models.has(k) || this.drawn.has(k) || !b.canPlace(block) || !b.consume(block)) return false;
      this.defenses.set(placed, block);
    }
    this.broken.delete(k);
    this.own.set(k, placed);
    const ck = `${at[0]},${at[2]}`;
    this.editedCols.add(ck);
    this.colTop.set(ck, Math.max(this.colTop.get(ck) ?? -Infinity, at[1]));
    this.editVersion++;
    this.dirtyOwn = true;
    this.urgentOwn = true;
    this.stats.placed++;
    return true;
  }

  private drop(at: THREE.Vector3, colour: THREE.Color) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.25), new THREE.MeshLambertMaterial({ color: colour }));
    m.position.copy(at); m.name = "play_drop";
    this.group.add(m);
    this.drops.push({ mesh: m, t: 0, v: new THREE.Vector3((Math.random() - 0.5) * 1.5, 3, (Math.random() - 0.5) * 1.5) });
  }

  /** Each frame: drops fall, spin and fly to you; the layer's own blocks are drawn again when they changed. */
  step(dt: number, eye: THREE.Vector3, base: World): boolean {
    for (const d of [...this.drops]) {
      d.t += dt;
      d.mesh.rotation.y += dt * 2;
      if (d.t < 0.5) {
        d.v.y -= 20 * dt;
        d.mesh.position.addScaledVector(d.v, dt);
        const floor = Math.floor(d.mesh.position.y - 0.125);
        if (this.solid(base, Math.floor(d.mesh.position.x), floor, Math.floor(d.mesh.position.z))) { d.mesh.position.y = floor + 1.125; d.v.set(0, 0, 0); }
      } else {
        const to = TMP_TO.set(eye.x, eye.y - 0.9, eye.z).sub(d.mesh.position);
        if (to.length() < 0.4 || d.t > 2) { d.mesh.removeFromParent(); d.mesh.geometry.dispose(); (d.mesh.material as THREE.Material).dispose(); this.drops.splice(this.drops.indexOf(d), 1); this.stats.picked++; continue; }
        d.mesh.position.addScaledVector(to.normalize(), Math.min(to.length(), dt * 9));
      }
    }
    if (this.dirtyOwn) {
      const now = performance.now();
      if (this.urgentOwn || now - this.lastOwnDraw >= 65) { this.lastOwnDraw = now; this.urgentOwn = false; this.drawOwn(); }
    }
    return this.drops.length > 0 || !!this.breaking || this.dirtyOwn;
  }

  /* 🎭 DOOMBEAM: one box and one material for every redraw, and room that doubles, so a ravine that uncovers thousands
     of blocks does not build a new mesh (and leak its box and material) each frame */
  private ownGeo = new THREE.BoxGeometry(1, 1, 1);
  private ownMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: grain() });
  private drawOwn() {
    this.dirtyOwn = false;
    const count = this.own.size;
    let mesh = this.ownMesh;
    if (!mesh || mesh.instanceMatrix.count < count) {
      mesh?.removeFromParent(); mesh?.dispose();
      mesh = new THREE.InstancedMesh(this.ownGeo, this.ownMat, Math.max(32, count * 2));
      /* Match gen_blocks: uncovered ravine dirt/stone walls receive shadows without blasting the shadow map! */
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.name = "play_own_blocks";
    }
    mesh.count = count;
    let i = 0;
    for (const o of this.own.values()) {
      TMP_MAT.makeTranslation(o.x + 0.5, o.y + 0.5, o.z + 0.5);
      mesh.setMatrixAt(i, TMP_MAT);
      mesh.setColorAt(i, TMP_COL.set(o.top ?? o.colour));
      i++;
    }
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.ownMesh = mesh;
    if (mesh.parent !== this.group) this.group.add(mesh);
  }

  dispose() {
    this.group.removeFromParent();
    this.ownMesh?.dispose(); this.ownGeo.dispose(); this.ownMat.dispose();
    /* the crack pictures and the grain are shared by every layer and stay */
    this.crack.geometry.dispose(); (this.crack.material as THREE.Material).dispose();
    this.outline.geometry.dispose(); (this.outline.material as THREE.Material).dispose();
    for (const d of this.drops) { d.mesh.removeFromParent(); d.mesh.geometry.dispose(); (d.mesh.material as THREE.Material).dispose(); }
    this.drops.length = 0;
  }
}

/** 🎭 DOOMBEAM: the pixel grain of a block's face (16 by 16, as the game's), tinted by each block's colour: the walls a dig
 * uncovers were flat colour, so a ravine's sides looked painted. Drawn once. */
let grainTex: THREE.Texture | null = null;
function grain(): THREE.Texture | null {
  if (grainTex || typeof document === "undefined") return grainTex;
  const c = document.createElement("canvas"); c.width = c.height = 16; const g = c.getContext("2d")!;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 0.78 + rnd() * 0.22 - (rnd() < 0.07 ? 0.22 : 0) + (rnd() < 0.05 ? 0.1 : 0); const b = Math.round(255 * Math.min(1, v)); g.fillStyle = `rgb(${b},${b},${b})`; g.fillRect(x, y, 1, 1); }
  /* a few darker cracks, as stone has */
  g.fillStyle = "rgba(0,0,0,.18)"; for (let i = 0; i < 5; i++) { let x = Math.floor(rnd() * 16), y = Math.floor(rnd() * 16); for (let k = 0; k < 4; k++) { g.fillRect(x, y, 1, 1); x = (x + (rnd() < 0.5 ? 1 : 0)) % 16; y = (y + 1) % 16; } }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return (grainTex = t);
}

const KIND_OF: Record<string, string> = { gen_blocks: "block", gen_grass: "grass", gen_logs: "log", gen_leaves: "leaves", gen_plants: "plant", gen_flowers: "plant" };
const KIND_COLOUR: Record<string, string> = { sand: "#d9cc93", gravel: "#857f7b", clay: "#9aa3b2", grass: "#7a5636", dirt: "#7a5636", stone: "#7d7d7d", log: "#6b5233", leaves: "#4c8a2a" };
