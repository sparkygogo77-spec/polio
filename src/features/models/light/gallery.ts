"use client";
/**
 * 💎 LIGHTLAB: what stands in the world for the workshop: a low polished floor with the block that is looked at in its
 * four takes (a wall and a loose cube of each), a trough of lava, and lamps. Lamps and lava are dragged where he wants
 * them: they stay on the block grid, Shift lifts them. All of it is in the rays' world too, so it lights and mirrors.
 */
import * as THREE from "three";
import { create } from "zustand";
import type { ModelStage } from "../viewer";
import { cellsOf, march, type Cell } from "../select/things";
import { worldTargets } from "../stage/targets";
import { KIT, kitBlock, pixelsOf } from "./kit/kit";
import { blockMat, meanOf, moveLava, tileOf } from "./tiles";
import { labFor } from "./lab";

export type LampKind = "warm" | "cold" | "green" | "lava";
export const LAMPS: Record<LampKind, { name: string; block: string; glow: [number, number, number]; px: [string, string, string] }> = {
  warm: { name: "Warm lamp", block: "lab_glowstone", glow: [5.2, 3.3, 1.5], px: ["#8a5a24", "#e8b25a", "#fff0b8"] },
  cold: { name: "Cold lamp", block: "lab_sea_lantern", glow: [3.2, 4.2, 4.4], px: ["#6fa6a4", "#c6ebe4", "#f4fffb"] },
  green: { name: "Green lamp", block: "lab_lantern", glow: [0.8, 5.4, 1.4], px: ["#0f5a24", "#37d860", "#d4ffd8"] },
  lava: { name: "Lava", block: "lava", glow: [9, 3.1, 0.55], px: ["", "", ""] },
};
type Put = { id: string; kind: LampKind; x: number; y: number; z: number };
type Show = { /** the block on the stage, "all" for every one, or null: no stage */ block: string | null; lava: string; /** where the stage's middle front is (block corner) */ at: [number, number, number] | null; puts: Put[] };
const KEY = "polio.light.stage.v1", START: Show = { block: null, lava: "B", at: null, puts: [] };
const read = (): Show => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Show> | null; return v ? { ...START, ...v, at: null, puts: [], block: v.block ?? null } : START; } catch { return START; } };
export const useShow = create<Show>()(() => (typeof window === "undefined" ? START : read()));
export function setShow(p: Partial<Show>) { useShow.setState(p); try { const { block, lava } = useShow.getState(); localStorage.setItem(KEY, JSON.stringify({ block, lava })); } catch { /* this visit only */ } }

type Cube = { x: number; y: number; z: number; block: string; take: string; placed?: boolean };
type Face = { cell: Cell; normal: Cell; distance: number };
/** World cell for the action, exact round model for the score. A take letter alone is not a round key. */
export type GalleryHit = Face & { block: string; take: string; model: string; label: string; placed: boolean };
const keyOf = (c: Cube) => `${c.x},${c.y},${c.z}`;
const worldCell = (c: Cube, o: Cell): Cell => [c.x + o[0], c.y + o[1], c.z + o[2]];
const localKey = (c: Cell, o: Cell) => `${c[0] - o[0]},${c[1] - o[1]},${c[2] - o[2]}`;
function visible(obj: THREE.Object3D) {
  for (let p: THREE.Object3D | null = obj; p; p = p.parent) if (!p.visible) return false;
  return true;
}
/** Every block of the stage, from its corner (pure: the test counts them). */
export function layout(block: string, lava: string): Cube[] {
  const out: Cube[] = [], put = (x: number, y: number, z: number, b: string, t: string) => out.push({ x, y, z, block: b, take: t });
  const takes = ["A", "B", "C", "D"];
  /* a footing under the floor and down its sides, so on a slope no lava shines out below */
  const foot = (x0: number, x1: number, z0: number, z1: number) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { put(x, -1, z, "polished_blackstone", "A"); if (x === x0 || x === x1 || z === z0 || z === z1) for (let y = -2; y >= -4; y--) put(x, y, z, "polished_blackstone_bricks", "A"); } };
  if (block === "all") {
    const half = Math.floor(KIT.length / 2); foot(-half - 1, half + 1, -1, 4);
    for (let x = -half - 1; x <= half + 1; x++) for (let z = -1; z <= 4; z++) put(x, 0, z, z === 2 && Math.abs(x) <= half ? "lava_still" : "polished_blackstone", z === 2 && Math.abs(x) <= half ? lava : "C");
    KIT.forEach((b, i) => takes.forEach((t, k) => put(i - half, 4 - k, 0, b.id, t)));
    return out;
  }
  foot(-9, 9, -2, 5);
  for (let x = -9; x <= 9; x++) for (let z = -2; z <= 5; z++) { const hot = z === 4 && Math.abs(x) <= 7 && Math.abs(x) % 5 !== 0; put(x, 0, z, hot ? "lava_still" : "polished_blackstone", hot ? lava : "C"); }
  takes.forEach((t, i) => {
    const cx = -8 + i * 5 - (i > 1 ? 1 : 0);
    for (let a = 0; a < 3; a++) for (let y = 1; y <= 3; y++) put(cx + a, y, 0, block, t);
    put(cx + 1, 1, 2, block, t);
  });
  return out;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
export class Gallery {
  readonly group = new THREE.Group();
  // Edits are per workshop layout and relative to its origin. Lamp moves rebuild the meshes,
  // but never erase edits. A removed cube is kept for Undo, not deleted from the kit.
  private edits = new Map<string, Map<string, { cube: Cube; removed: boolean }>>();
  private grid = new Map<string, Cube>();
  private instances = new WeakMap<THREE.Object3D, Cube[]>();
  private layoutKey = "";
  private cubes: THREE.InstancedMesh[] = []; private lamps = new Map<string, THREE.Mesh>(); private mats = new Map<string, THREE.MeshStandardMaterial>();
  private key = ""; private drag: { id: string; plane: THREE.Plane; off: THREE.Vector3; y: number } | null = null; private ray = new THREE.Raycaster(); private un: () => void;

  constructor(readonly st: ModelStage) {
    this.group.name = "light_stage"; st.scene.add(this.group);
    const el = st.renderer.domElement, down = (e: PointerEvent) => this.down(e), move = (e: PointerEvent) => this.move(e), up = () => this.up();
    el.addEventListener("pointerdown", down, { capture: true }); window.addEventListener("pointermove", move, { capture: true }); window.addEventListener("pointerup", up, { capture: true });
    const a = useShow.subscribe(() => { this.key = ""; st.isDirty = true; });
    this.un = () => { a(); el.removeEventListener("pointerdown", down, { capture: true }); window.removeEventListener("pointermove", move, { capture: true }); window.removeEventListener("pointerup", up, { capture: true }); };
  }
  /** Each frame while the workshop is on: the stage is what was asked for; lava flows. True: something moved. */
  frame(now: number): boolean {
    const s = useShow.getState(), key = JSON.stringify(s);
    if (this.hold && (!s.block || !s.at || this.st.flyer?.on || this.st.controls.target.distanceTo(new THREE.Vector3(...s.at)) > 40)) this.hold = false;
    if (key !== this.key) { if (s.block && !s.at) { setShow({ at: this.ahead() }); return true; } this.key = key; this.build(); }
    return moveLava(now);
  }
  /** A level spot before the camera, clear of the one who lives here. */
  private ahead(): [number, number, number] {
    const st = this.st, w = st.oneWorld(), t = st.flyer?.on ? st.camera.position : st.controls.target, d = st.camera.getWorldDirection(new THREE.Vector3()); d.y = 0; if (d.lengthSq() < 1e-4) d.set(0, 0, -1); d.normalize();
    const far = st.flyer?.on ? 14 : Math.max(10, (st.mainR || 1) * 1.6 + 14), x = Math.round(t.x + d.x * far), z = Math.round(t.z + d.z * far); let y = -1e9;
    for (let i = -9; i <= 9; i += 3) for (let k = -2; k <= 5; k += 2) { const h = w?.heightAt(x + i, z + k) ?? 0; if (Number.isFinite(h)) y = Math.max(y, h); const wet = w?.waterAt(x + i, z + k); if (wet !== null && wet !== undefined) y = Math.max(y, Math.ceil(wet)); }
    return [x, y > -1e8 ? Math.round(y) : 0, z];
  }
  private lampMat(k: LampKind) {
    let m = this.mats.get(k); if (m) return m; if (k === "lava") return blockMat("lava_still", useShow.getState().lava);
    const L = LAMPS[k], d = new Uint8Array(16 * 16 * 4), c = L.px.map((h) => new THREE.Color(h).convertLinearToSRGB());
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const e = Math.min(x, y, 15 - x, 15 - y), q = e === 0 ? 0 : (x * 7 + y * 13 + ((x * y) % 5)) % 4 === 0 ? 1 : 2, v = c[q]!; d.set([v.r * 255, v.g * 255, v.b * 255, 255], (y * 16 + x) * 4); }
    const t = new THREE.DataTexture(d, 16, 16, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 2.2, roughness: 0.5 }); this.mats.set(k, m); return m;
  }
  private build() {
    const s = useShow.getState(), lab = labFor(this.st), vox = lab.voxels, laid: { x: number; y: number; z: number; id: number }[] = [];
    for (const m of this.cubes) { m.removeFromParent(); m.dispose(); } this.cubes = [];
    const idOf = (b: string, t: string) => vox.idOf(`lab/${b}/${t}`, () => { const a = meanOf(pixelsOf(b, t)), k = kitBlock(b); return { colour: a.colour, glow: a.glow > 0.01 ? k?.glow : undefined, cover: a.glow, tile: tileOf(b, t) }; });
    this.grid.clear();
    this.layoutKey = s.block ? `${s.block}/${s.lava}` : "";
    if (s.block && s.at) {
      const by = new Map<string, Cube[]>(), o = s.at;
      for (const c of layout(s.block, s.lava)) this.grid.set(keyOf(c), c);
      for (const [key, edit] of this.edits.get(this.layoutKey) ?? []) {
        if (edit.removed) this.grid.delete(key);
        else this.grid.set(key, edit.cube);
      }
      for (const c of this.grid.values()) {
        const k = `${c.block}/${c.take}`;
        (by.get(k) ?? by.set(k, []).get(k)!).push(c);
      }
      const m4 = new THREE.Matrix4();
      for (const [k, list] of by) {
        const [b, t] = k.split("/") as [string, string], side = blockMat(b, t), top = kitBlock(b)?.top, mat = top ? [side, side, blockMat(top, t), blockMat(top, t), side, side] : side, im = new THREE.InstancedMesh(BOX, mat, list.length);
        list.forEach((c, i) => { const x = o[0] + c.x, y = o[1] + c.y, z = o[2] + c.z; im.setMatrixAt(i, m4.makeTranslation(x + 0.5, y + 0.5, z + 0.5)); laid.push({ x, y, z, id: idOf(b, t) }); });
        this.instances.set(im, list);
        im.name = `light_${b}_${t}`; im.castShadow = b !== "lava_still"; im.receiveShadow = true; im.computeBoundingSphere(); this.group.add(im); this.cubes.push(im);
      }
    }
    for (const [id, m] of this.lamps) if (!s.puts.some((p) => p.id === id)) { m.removeFromParent(); this.lamps.delete(id); }
    for (const p of s.puts) {
      let m = this.lamps.get(p.id); if (!m) { m = new THREE.Mesh(BOX, this.lampMat(p.kind)); m.name = `light_put_${p.id}`; this.lamps.set(p.id, m); this.group.add(m); }
      m.position.set(p.x + 0.5, p.y + 0.5, p.z + 0.5);
      laid.push({ x: p.x, y: p.y, z: p.z, id: p.kind === "lava" ? idOf("lava_still", s.lava) : vox.idOf(LAMPS[p.kind].block, () => ({ colour: [0.8, 0.8, 0.7], glow: LAMPS[p.kind].glow })) });
    }
    vox.lay(laid); lab.stir(24); this.st.sun.stale = true; this.st.isDirty = true;
  }
  private origin(): Cell | null {
    const s = useShow.getState();
    return this.key && s.block && visible(this.group) ? s.at : null;
  }
  /** Nearest visible surface. Don't take a score through a lamp, a creature, or intervening terrain. */
  private surface(x: number, y: number, allowGround: boolean): { face: Face; sample?: GalleryHit } | null {
    const o = this.origin(), st = this.st;
    if (!o || this.drag || document.pointerLockElement) return null;
    const rect = st.renderer.domElement.getBoundingClientRect();
    if (!(x >= rect.left && y >= rect.top && x < rect.left + rect.width && y < rect.top + rect.height)) return null;
    const ray = st.rayAt(x, y), rc = new THREE.Raycaster(ray.origin, ray.direction, 0, 220);
    const hit = rc.intersectObjects(this.cubes, false).find((h) => h.instanceId != null && visible(h.object));
    if (!hit && !allowGround) return null;
    const world = st.oneWorld(), gen = st.gen && world.kind !== "place" ? { ground: world.kind, seed: world.seed } : null;
    const ground = march(cellsOf(world, gen), ray.origin.toArray(), ray.direction.toArray(), hit?.distance ?? rc.far);
    const terrain = ground && ground.dist > 0 && (!hit || ground.dist < hit.distance - 1e-5);
    if (terrain && !allowGround) return null;
    if (!terrain && !hit) return null;
    rc.far = terrain ? ground.dist : hit!.distance;
    const occluders: THREE.Object3D[] = [...this.lamps.values(), ...st.guests.map((g) => g.root), ...worldTargets(st).map((b) => b.root)];
    if (st.root) occluders.push(st.root);
    if (st.anvil) occluders.push(st.anvil.block);
    if (st.anvil?.now) occluders.push(st.anvil.now.root);
    if (rc.intersectObjects(occluders, true).some((h) => (h.object as THREE.Mesh).isMesh && visible(h.object))) return null;
    if (terrain) return { face: { cell: ground.cell, normal: ground.face, distance: ground.dist } };
    if (!hit?.face || hit.instanceId == null) return null;
    const c = this.instances.get(hit.object)?.[hit.instanceId];
    if (!c) return null;
    const b = kitBlock(c.block), t = b?.takes.find((take) => take.id === c.take);
    if (!b || !t) return null;
    // The gallery only translates unit boxes, so the local face normal is also the world grid step.
    const n = hit.face.normal, face: Face = { cell: worldCell(c, o), normal: [n.x || 0, n.y || 0, n.z || 0], distance: hit.distance };
    const sample: GalleryHit = { ...face, block: b.id, take: t.id, model: `${b.id}_${t.id}`, label: `${b.name} ${t.id} · ${t.name}`, placed: !!c.placed };
    return { face, sample };
  }
  pick(x: number, y: number): GalleryHit | null { return this.surface(x, y, false)?.sample ?? null; }
  private change(cube: Cube, removed: boolean) {
    let map = this.edits.get(this.layoutKey);
    if (!map) this.edits.set(this.layoutKey, map = new Map());
    map.set(keyOf(cube), { cube, removed });
    this.build();
    return true;
  }
  private free(cell: Cell) {
    const [x, y, z] = cell;
    if (useShow.getState().puts.some((p) => p.x === x && p.y === y && p.z === z)) return false;
    const w = this.st.oneWorld();
    if (!w.inside(x + 0.5, z + 0.5, 0)) return false;
    const gen = this.st.gen && w.kind !== "place" ? { ground: w.kind, seed: w.seed } : null;
    const kind = cellsOf(w, gen).at(x, y, z).kind;
    return kind === "air" || kind === "water";
  }
  /** Without a second click, copy onto the exact face originally selected. */
  place(sample: GalleryHit, x?: number, y?: number): boolean {
    const o = this.origin();
    if (!o || !kitBlock(sample.block)?.takes.some((t) => t.id === sample.take)) return false;
    const target = x === undefined && y === undefined ? sample :
      x !== undefined && y !== undefined ? this.surface(x, y, true)?.face : null;
    if (!target) return false;
    const [a, b, c] = target.cell, [i, j, k] = target.normal;
    const cell: Cell = [a + i, b + j, c + k];
    if (this.grid.has(localKey(cell, o)) || !this.free(cell)) return false;
    return this.change({ x: cell[0] - o[0], y: cell[1] - o[1], z: cell[2] - o[2], block: sample.block, take: sample.take, placed: true }, false);
  }
  scrap(sample: GalleryHit, undo: boolean): boolean {
    const o = this.origin();
    if (!o) return false;
    const key = localKey(sample.cell, o), current = this.grid.get(key), edit = this.edits.get(this.layoutKey)?.get(key);
    const cube = undo ? edit?.cube : current;
    if (!cube || cube.block !== sample.block || cube.take !== sample.take || !!cube.placed !== sample.placed) return false;
    if (undo && (current || !edit?.removed || (cube.placed && !this.free(sample.cell)))) return false;
    return this.change(cube, !undo);
  }
  /** Client coordinates for testing the samples without changing the camera. */
  sampleSpots() {
    const o = this.origin();
    if (!o) return [];
    const out: { model: string; x: number; y: number; placed: boolean }[] = [];
    for (const c of this.grid.values()) {
      if (c.y <= 0 && !c.placed) continue;
      const p = this.st.toScreen(new THREE.Vector3(...worldCell(c, o)).addScalar(0.5));
      if (p.front) out.push({ model: `${c.block}_${c.take}`, x: p.x, y: p.y, placed: !!c.placed });
    }
    return out;
  }
  /** One more lamp or block of lava, where he looks. */
  add(kind: LampKind) {
    const s = useShow.getState(), st = this.st, n = s.puts.length, w = st.oneWorld(); let at: [number, number, number];
    if (s.at && s.block) at = [s.at[0] - 4 + ((n * 5) % 15), s.at[1] + 1, s.at[2] + 2 + (n % 2)];
    else { const c = st.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(st.flyer?.on ? 6 : 0).add(st.flyer?.on ? st.camera.position : st.controls.target), x = Math.floor(c.x) + 2 + (n % 4) * 2, z = Math.floor(c.z) + 2; at = [x, Math.round(w?.heightAt(x + 0.5, z + 0.5) ?? 0), z]; }
    setShow({ puts: [...s.puts, { id: `${kind}${Date.now().toString(36)}${n}`, kind, x: at[0], y: at[1], z: at[2] }] });
  }
  private aim(e: PointerEvent) { const b = this.st.renderer.domElement.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.st.camera); return this.ray.ray; }
  private down(e: PointerEvent) {
    if (e.button !== 0 || !this.lamps.size || document.pointerLockElement) return;
    this.aim(e); const hit = this.ray.intersectObjects([...this.lamps.values()], false)[0]; if (!hit) return;
    const wall = this.ray.intersectObjects(this.cubes, false)[0]; if (wall && wall.distance < hit.distance) return;
    const id = [...this.lamps].find(([, m]) => m === hit.object)![0], p = hit.object.position;
    e.stopPropagation(); e.preventDefault(); this.st.controls.enabled = false;
    this.drag = { id, plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y), off: p.clone().sub(hit.point), y: e.clientY };
  }
  private move(e: PointerEvent) {
    const d = this.drag; if (!d) return; e.stopPropagation();
    const s = useShow.getState(), p = s.puts.find((x) => x.id === d.id); if (!p) return; let { x, y, z } = p;
    if (e.shiftKey) { const up = Math.round((d.y - e.clientY) / 28); if (up) { y += up; d.plane.constant -= up; d.y = e.clientY; } }
    else { const at = this.aim(e).intersectPlane(d.plane, new THREE.Vector3()); d.y = e.clientY; if (at && at.distanceTo(this.st.camera.position) < 120) { x = Math.floor(at.x + d.off.x); z = Math.floor(at.z + d.off.z); } }
    if (x !== p.x || y !== p.y || z !== p.z) setShow({ puts: s.puts.map((q) => (q.id === p.id ? { ...q, x, y, z } : q)) });
  }
  private up() { if (!this.drag) return; this.drag = null; this.st.controls.enabled = true; }
  clear() { this.hold = false; if (!this.cubes.length && !this.lamps.size) return; for (const m of this.cubes) { m.removeFromParent(); m.dispose(); } this.cubes = []; for (const m of this.lamps.values()) m.removeFromParent(); this.lamps.clear(); this.key = ""; labFor(this.st).voxels.lay([]); this.st.sun.stale = true; this.st.isDirty = true; }
  /** the camera stands before the stage and does not go along with the creature (stage/places.ts) */ hold = false;
  /** Where each lamp is on the page (the test drags one). */
  spots() { const b = this.st.renderer.domElement.getBoundingClientRect(); return [...this.lamps].map(([id, m]) => { const v = m.position.clone().project(this.st.camera); return { id, x: b.left + ((v.x + 1) / 2) * b.width, y: b.top + ((1 - v.y) / 2) * b.height }; }); }
  /** Looks at the stage from the front (the free camera only), or close up at one take (0 to 3). */
  look(take?: number) { this.hold = true; const a = useShow.getState().at, st = this.st; if (!a || st.flyer?.on) return; const near = take !== undefined && useShow.getState().block !== "all", x = near ? a[0] - 6.5 + take! * 5 - (take! > 1 ? 1 : 0) : a[0] + 0.5; st.controls.target.set(x, a[1] + (near ? 1.9 : 2.2), a[2] + (near ? 1.2 : 1)); st.camera.position.set(x + (near ? 2.4 : 3), a[1] + (near ? 3.3 : 4.6), a[2] + (near ? 8 : 15)); st.camera.lookAt(st.controls.target); st.controls.update(); st.isDirty = true; }
  dispose() { this.un(); this.up(); for (const m of this.cubes) m.dispose(); this.group.removeFromParent(); for (const m of this.mats.values()) { m.map?.dispose(); m.dispose(); } }
}
const all = new WeakMap<ModelStage, Gallery>();
export const galleryOf = (st: ModelStage) => all.get(st) ?? null;
export const pickGallery = (st: ModelStage, clientX: number, clientY: number) => galleryOf(st)?.pick(clientX, clientY) ?? null;
export const placeGallery = (st: ModelStage, sample: GalleryHit, clientX?: number, clientY?: number) => galleryOf(st)?.place(sample, clientX, clientY) ?? false;
export const scrapGallery = (st: ModelStage, sample: GalleryHit) => galleryOf(st)?.scrap(sample, false) ?? false;
export const restoreGallery = (st: ModelStage, sample: GalleryHit) => galleryOf(st)?.scrap(sample, true) ?? false;
export const gallerySpots = (st: ModelStage) => galleryOf(st)?.sampleSpots() ?? [];
export function galleryFor(st: ModelStage): Gallery { let g = all.get(st); if (!g) { g = new Gallery(st); all.set(st, g); } return g; }
export function freeGallery(st: ModelStage) { all.get(st)?.dispose(); all.delete(st); }
