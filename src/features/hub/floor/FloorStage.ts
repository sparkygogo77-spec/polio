/**
 * 🦕 MODELFLOOR: the 3D side of the floor (`floorRules.ts` has J's words and the numbers).
 *
 * One renderer for every model. Mobs stand in one line on one floor of block-sized squares, biggest first, each at its
 * size in the game, each showing its front; only the one in focus, the one before and the one after are drawn (and
 * only those are ever asked of the Helper), unless J asks for the whole line. The camera glides to the one in focus and
 * comes down and in for a small mob. A player-sized figure stands by the one in focus.
 *
 * Items come onto a bench instead: an anvil on the ground, seen from a player's eyes; a ring drops to the ground and
 * lies as a dropped item does, a lantern is set on the anvil, the sun on the far side of its face.
 *
 * A picture is drawn only when something moved (the camera, an arriving item, the idle of the mob in focus).
 */
import * as THREE from "three";
import { lateSize } from "@/core/lib/lateSize";
import { letGo, watchContext, type ContextCare } from "./contextCare";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { loadModel } from "@/features/hub/stage/body";
import { bodyBox } from "@/features/models/poseTile";
import { wearJSpider } from "@/features/creatures/looks";
import { loopClip } from "@/features/creatures/blend";
import {
  EYE, FACE_HOUR, SUN_HOUR, VIEW_HOUR, arriveAt, benchFor, camFor, camWhole, clockAngle, gameLength, lineUp, shownAt, stepFocus,
  type Bench, type Cam, type Size3, type Spot,
} from "./floorRules";

export type FloorModel = { id: string; name: string; url: string };
export type Mode = "mobs" | "items";
type Ent = {
  m: FloorModel; holder: THREE.Group; shift: THREE.Group; turn: THREE.Group; state: "none" | "loading" | "ready" | "off";
  /** its size on the floor, in blocks */ w: number; h: number; d: number; mixer: THREE.AnimationMixer | null; grow: number;
  spot: Spot | null; bench: Bench | null; restY: number; own: Size3 | null;
};
export type Hit = { id: string; name: string; x: number; y: number; w: number; h: number; focus: boolean };
export type FloorState = {
  mode: Mode; focus: number; focusId: string | null; count: number; order: string[]; lengths: number[]; shown: string[]; loaded: string[]; whole: boolean; pinned: string[];
  frames: number; cam: number[]; target: number[]; dist: number; sizes: Record<string, number[]>; arriving: boolean; lean: boolean; settled: boolean; asked: number;
};

const HEAD = /head|skull|jaw|snout|face|mouth|beak|fang|mandible|chelicer|eye|nose|neck/i;
const FOV = 32, ITEM_FOV = 38;
const TURN = (-8 * Math.PI) / 180;
const free = (o: THREE.Object3D) => o.traverse((x) => { const me = x as THREE.Mesh; me.geometry?.dispose(); const mt = me.material as THREE.Material | THREE.Material[] | undefined; for (const k of Array.isArray(mt) ? mt : mt ? [mt] : []) k.dispose(); });

export class FloorStage {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 4000);
  private sun = new THREE.DirectionalLight(0xfff1dc, 2.5);
  private land = new THREE.Group();
  private bench = new THREE.Group();
  private anvil = new THREE.Group();
  private player = new THREE.Group();
  private mobs: Ent[] = [];
  private items: Ent[] = [];
  private at = { pos: new THREE.Vector3(0, 3, 10), tgt: new THREE.Vector3() };
  private goal = { pos: new THREE.Vector3(0, 3, 10), tgt: new THREE.Vector3() };
  private jumped = false;
  private dirty = true;
  private gone = false;
  private w = 0; private h = 0;
  private arriveT = 0;
  private asked = 0;
  private sizes: Record<string, Size3> = {};
  mode: Mode = "mobs";
  focus = { mobs: 0, items: 0 };
  whole = false;
  lean = false;
  pinned: string[] = [];
  frames = 0;
  /** J's drag: degrees round and up from the stage's own shot. */
  look = { az: 0, el: 0 };
  onChange: (() => void) | null = null;
  private care: ContextCare;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    /* 🧯 C117: taken away by the browser, it rests; given back, it draws again. */
    this.care = watchContext(canvas, { onLost: () => this.onChange?.(), onRestored: () => { this.dirty = true; this.onChange?.(); } });
    this.scene.background = new THREE.Color("#0d1020");
    this.scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x40362c, 1.5), this.sun, this.sun.target, this.land, this.bench, this.player);
    this.makePlayer(); this.makeBench();
  }

  /* ---------- what stands on it ---------- */
  private ent(m: FloorModel): Ent {
    const holder = new THREE.Group(), shift = new THREE.Group(), turn = new THREE.Group();
    holder.add(shift); shift.add(turn); holder.visible = false;
    this.scene.add(holder);
    return { m, holder, shift, turn, state: "none", w: 1, h: 1, d: 1, mixer: null, grow: 0, spot: null, bench: null, restY: 0, own: null };
  }
  private drop(list: Ent[]) { for (const e of list) { e.mixer?.stopAllAction(); this.scene.remove(e.holder); } }

  /** J's own answers to "how big is it in the game?" (the course keeps them), by model id. */
  setSizes(sizes: Record<string, Size3>) { this.sizes = sizes; this.place(); }

  setMobs(list: readonly FloorModel[]) {
    const key = (l: readonly { m: FloorModel }[]) => l.map((e) => e.m.url).sort().join("|");
    if (key(this.mobs) === [...list].map((m) => m.url).sort().join("|") && this.mobs.length) return;
    const was = this.mobs[this.focus.mobs]?.m.id ?? null;
    this.drop(this.mobs);
    this.mobs = list.map((m) => this.ent(m));
    this.place(was);
  }
  /** Sorts the line (biggest first) and stands each mob at its place; a model already read keeps its size. */
  private place(keep: string | null = this.mobs[this.focus.mobs]?.m.id ?? null) {
    const spots = lineUp(this.mobs.map((e) => ({ id: e.m.id, name: e.m.name, length: gameLength(e.m.name, e.own, this.sizes[e.m.id] ?? null) })));
    const by = new Map(this.mobs.map((e) => [e.m.id, e]));
    this.mobs = spots.map((s) => { const e = by.get(s.id)!; e.spot = s; e.holder.position.set(s.x, 0, s.z); if (e.state === "ready") this.fit(e); return e; });
    const i = keep ? this.mobs.findIndex((e) => e.m.id === keep) : -1;
    this.focus.mobs = i >= 0 ? i : Math.min(this.focus.mobs, Math.max(0, this.mobs.length - 1));
    this.makeFloor(spots);
    this.touch();
  }
  setItems(list: readonly FloorModel[]) {
    if (this.items.map((e) => e.m.url).join("|") === list.map((m) => m.url).join("|") && this.items.length) return;
    this.drop(this.items);
    this.items = list.map((m) => { const e = this.ent(m); e.bench = benchFor(m.name); return e; });
    this.focus.items = Math.min(this.focus.items, Math.max(0, this.items.length - 1));
    this.arriveT = 0;
    this.touch();
  }

  private list() { return this.mode === "mobs" ? this.mobs : this.items; }
  private shownSet(): Set<Ent> {
    const l = this.list(), f = this.focus[this.mode];
    if (this.mode === "items") return new Set(l[f] ? [l[f]!] : []);
    const pins = this.pinned.map((id) => l.findIndex((e) => e.m.id === id)).filter((i) => i >= 0);
    return new Set(shownAt(f, l.length, this.whole, pins).map((i) => l[i]!));
  }

  /** Opens a model the first time it shows. */
  private want(e: Ent) {
    if (e.state !== "none") return;
    e.state = "loading"; this.asked++;
    void loadModel(e.m.url).then((gltf) => {
      if (this.gone) return;
      const root = cloneSkinned(gltf.scene);
      wearJSpider(root as unknown as Parameters<typeof wearJSpider>[0]);
      e.turn.add(root);
      const idle = (gltf.animations ?? []).find((c) => /idle|breath/i.test(c.name));
      if (idle && !e.bench) { e.mixer = new THREE.AnimationMixer(root); e.mixer.clipAction(loopClip(idle, (n, d, t) => new THREE.AnimationClip(n, d, t))).play(); e.mixer.setTime(0); }
      e.state = "ready";
      this.fit(e);
      if (!e.bench && !this.sizes[e.m.id]) { const before = gameLength(e.m.name, null, null), now = gameLength(e.m.name, e.own, null); if (before !== now) this.place(); }
      this.touch(); this.onChange?.();
    }).catch((err) => { console.warn("[modelfloor] a model did not open", e.m.name, err); e.state = "off"; this.onChange?.(); });
  }

  /** Turns the model to show its front, sizes it to the game, and stands its feet on the floor at its place. */
  private fit(e: Ent) {
    const root = e.turn.children[0];
    if (!root) return;
    e.shift.position.set(0, 0, 0); e.turn.rotation.set(0, 0, 0); e.turn.scale.setScalar(1);
    const hp = e.holder.position.clone(), hs = e.holder.scale.clone();
    e.holder.position.set(0, 0, 0); e.holder.scale.setScalar(1);
    let box = bodyBox(e.turn);
    if (box.isEmpty()) box = new THREE.Box3().setFromObject(e.turn);
    const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    if (e.bench) {
      /* A ring lies flat as a dropped item does: its thinnest side up. */
      if (e.bench.kind === "ring") { if (size.z <= size.x && size.z < size.y) e.turn.rotation.x = -Math.PI / 2; else if (size.x < size.y && size.x < size.z) e.turn.rotation.z = Math.PI / 2; }
      e.turn.scale.setScalar(e.bench.size / Math.max(size.x, size.y, size.z, 1e-4));
      e.turn.rotation.y = clockAngle(FACE_HOUR);
    } else {
      /* Its front: where its head is from its middle (else its long side). */
      let head: THREE.Object3D | null = null;
      root.traverse((o) => { if (!head && HEAD.test(o.name) && !/prey|chunk|fish|crab_bit|victim|carcass/i.test(o.name)) head = o; });
      const p = head ? (head as THREE.Object3D).getWorldPosition(new THREE.Vector3()) : null;
      let fx = p ? p.x - mid.x : 0, fz = p ? p.z - mid.z : 0;
      if (Math.hypot(fx, fz) < Math.max(size.x, size.z) * 0.05) { fx = size.x > size.z * 1.15 ? 1 : 0; fz = fx ? 0 : 1; }
      const alongX = Math.abs(fx) > Math.abs(fz);
      e.own = { w: alongX ? size.z : size.x, h: size.y, d: alongX ? size.x : size.z };
      const len = gameLength(e.m.name, e.own, this.sizes[e.m.id] ?? null);
      e.turn.scale.setScalar(len / Math.max(e.own.d, 1e-4));
      e.turn.rotation.y = TURN - Math.atan2(fx, fz);
    }
    const b = bodyBox(e.turn), fitted = b.isEmpty() ? new THREE.Box3().setFromObject(e.turn) : b;
    const c = fitted.getCenter(new THREE.Vector3()), s = fitted.getSize(new THREE.Vector3());
    e.shift.position.set(-c.x, -fitted.min.y, -c.z);
    e.w = s.x; e.h = s.y; e.d = s.z;
    e.holder.position.copy(hp); e.holder.scale.copy(hs);
  }

  /* ---------- the ground ---------- */
  private makeFloor(spots: readonly Spot[]) {
    for (const o of [...this.land.children]) { free(o); this.land.remove(o); }
    const a = spots[0], b = spots[spots.length - 1];
    const cx = a && b ? (a.x + b.x) / 2 : 0, cz = a && b ? (a.z + b.z) / 2 : 0;
    const span = a && b ? Math.hypot(b.x - a.x, b.z - a.z) + a.length * 3 + 24 : 48;
    /* One square a block, so every mob's size is read off the floor. */
    const side = Math.min(600, Math.ceil(span / 2) * 2);
    const grid = new THREE.GridHelper(side, side, 0x8795c4, 0x2c3552);
    grid.position.set(Math.round(cx), 0, Math.round(cz));
    (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.55;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(side, side), new THREE.MeshStandardMaterial({ color: 0x151a2c, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(grid.position.x, -0.02, grid.position.z);
    this.land.add(floor, grid);
  }
  /** A player, 1.8 blocks tall, for scale. */
  private makePlayer() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x9fb4e8, roughness: 0.9, transparent: true, opacity: 0.85 });
    const part = (w: number, h: number, d: number, y: number, x = 0) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); me.position.set(x, y + h / 2, 0); this.player.add(me); };
    part(0.24, 0.72, 0.24, 0, -0.125); part(0.24, 0.72, 0.24, 0, 0.125); part(0.5, 0.68, 0.26, 0.72); part(0.2, 0.68, 0.24, 0.72, -0.36); part(0.2, 0.68, 0.24, 0.72, 0.36); part(0.46, 0.4, 0.46, 1.4);
    this.player.name = "player";
  }
  private makeBench() {
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), new THREE.MeshStandardMaterial({ color: 0x5f8f3e, roughness: 1 }));
    grass.rotation.x = -Math.PI / 2;
    const grid = new THREE.GridHelper(48, 48, 0x4a7430, 0x4a7430);
    grid.position.y = 0.002; (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.5;
    const iron = new THREE.MeshStandardMaterial({ color: 0x4a4c52, roughness: 0.6, metalness: 0.55, flatShading: true });
    const box = (w: number, h: number, d: number, y: number) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), iron); me.position.y = y + h / 2; this.anvil.add(me); };
    /* A block-sized anvil: foot, waist, neck, the long top. */
    box(0.75, 0.25, 0.75, 0); box(0.5, 0.0625, 0.625, 0.25); box(0.25, 0.3125, 0.5, 0.3125); box(0.625, 0.375, 1, 0.625);
    this.bench.add(grass, grid, this.anvil);
    this.bench.visible = false;
  }

  /* ---------- J's hand ---------- */
  setMode(m: Mode) { if (m === this.mode) return; this.mode = m; this.look = { az: 0, el: 0 }; this.jumped = false; this.arriveT = 0; this.touch(); }
  step(dir: number) { this.focusAt(stepFocus(this.focus[this.mode], dir, this.list().length)); }
  focusAt(i: number) {
    const n = this.list().length;
    const to = Math.max(0, Math.min(n - 1, i));
    if (to === this.focus[this.mode]) return;
    this.focus[this.mode] = to; this.look = { az: 0, el: 0 };
    if (this.mode === "items") this.arriveT = 0;
    this.touch(); this.onChange?.();
  }
  focusId(id: string) { const i = this.list().findIndex((e) => e.m.id === id); if (i >= 0) this.focusAt(i); return i >= 0; }
  setWhole(on: boolean) { this.whole = on; this.touch(); }
  setLean(on: boolean) { this.lean = on; this.touch(); }
  pin(id: string) { this.pinned = this.pinned.includes(id) ? this.pinned.filter((x) => x !== id) : [...this.pinned, id]; this.touch(); this.onChange?.(); }
  orbit(dx: number, dy: number) { this.look.az -= dx * 0.35; this.look.el = Math.max(-6, Math.min(70, this.look.el + dy * 0.25)); this.touch(); }
  resetLook() { this.look = { az: 0, el: 0 }; this.touch(); }
  touch() { this.dirty = true; }
  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.cam.aspect = w / Math.max(1, h);
    this.late.mark();
  }
  /* The canvas takes the new size in the frame that draws it (lateSize.ts): emptied here, it blinked at every step of a drag. */
  private late = lateSize(() => {
    this.renderer.setPixelRatio(Math.min(1.5, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1));
    this.renderer.setSize(this.w, this.h, false);
  }, () => this.touch());

  /* ---------- a frame ---------- */
  private aimAt(): Cam {
    const aspect = this.w / Math.max(1, this.h);
    if (this.mode === "items") {
      const e = this.items[this.focus.items], y = e?.bench?.on === "ground" ? 0 : 1;
      const a = clockAngle(VIEW_HOUR), far = this.lean ? 0.95 : 2.3, eye = this.lean ? Math.max(y + 0.45, 1.05) : EYE;
      const ty = y + (e ? e.h * 0.5 : 0.2);
      return { tx: 0, ty, tz: 0, x: Math.sin(a) * far, y: eye, z: Math.cos(a) * far, dist: Math.hypot(far, eye - ty) };
    }
    const e = this.mobs[this.focus.mobs];
    if (this.whole) return camWhole(this.mobs.map((x) => x.spot!).filter(Boolean), aspect, FOV);
    if (!e?.spot) return { tx: 0, ty: 1, tz: 0, x: -3, y: 2, z: 9, dist: 10 };
    return camFor(e.spot, e.state === "ready" ? e.h : e.spot.length * 0.45, aspect, FOV);
  }

  /** Moves everything on by `dt` seconds and draws if anything changed. True when it drew. */
  frame(dt: number): boolean {
    if (this.gone || this.w < 8 || this.care.lost()) return false;
    const items = this.mode === "items";
    const shown = this.shownSet();
    let moving = false;
    this.bench.visible = items; this.land.visible = !items;
    (this.scene.background as THREE.Color).set(items ? "#8fc2f2" : "#0d1020");
    for (const list of [this.mobs, this.items]) for (const e of list) {
      const on = shown.has(e) && list === this.list();
      if (on) this.want(e);
      const to = on && e.state === "ready" ? 1 : 0;
      if (e.grow !== to) { e.grow = Math.abs(to - e.grow) < 0.02 ? to : e.grow + (to - e.grow) * Math.min(1, dt * 12); moving = true; }
      e.holder.visible = e.grow > 0.01;
      if (!e.bench) e.holder.scale.setScalar(0.82 + 0.18 * e.grow);
    }
    const f = this.list()[this.focus[this.mode]];
    if (items) {
      this.anvil.visible = f?.bench?.on !== "ground";
      if (f?.bench && f.state === "ready") {
        const a = arriveAt(f.bench, this.arriveT);
        if (!a.done) { this.arriveT += dt; moving = true; }
        const y = f.bench.on === "ground" ? 0 : 1;
        f.holder.position.set(a.dx, y + a.dy, 0);
        f.holder.rotation.z = a.tilt;
      }
    } else if (f?.mixer && f.state === "ready" && !this.whole) { f.mixer.update(dt); moving = true; }

    /* The camera glides to its place (the first picture is already there). */
    const g = this.aimAt();
    this.goal.tgt.set(g.tx, g.ty, g.tz);
    const off = new THREE.Vector3(g.x - g.tx, g.y - g.ty, g.z - g.tz);
    if (this.look.az || this.look.el) {
      const d = off.length(), az = Math.atan2(off.x, off.z) + THREE.MathUtils.degToRad(this.look.az), el = Math.max(-0.05, Math.min(1.45, Math.asin(off.y / d) + THREE.MathUtils.degToRad(this.look.el)));
      off.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
    }
    this.goal.pos.copy(this.goal.tgt).add(off);
    if (!this.jumped) { this.at.pos.copy(this.goal.pos); this.at.tgt.copy(this.goal.tgt); this.jumped = true; this.dirty = true; }
    const gap = this.at.pos.distanceTo(this.goal.pos) + this.at.tgt.distanceTo(this.goal.tgt);
    if (gap > g.dist * 1e-3) { const k = Math.min(1, dt * 6.5); this.at.pos.lerp(this.goal.pos, k); this.at.tgt.lerp(this.goal.tgt, k); moving = true; }
    else if (gap > 0) { this.at.pos.copy(this.goal.pos); this.at.tgt.copy(this.goal.tgt); this.dirty = true; }
    if (!moving && !this.dirty) return false;

    const dist = this.at.pos.distanceTo(this.at.tgt);
    this.cam.fov = items ? ITEM_FOV : FOV;
    this.cam.position.copy(this.at.pos); this.cam.lookAt(this.at.tgt);
    this.cam.near = Math.max(0.02, dist / 200); this.cam.far = dist * 30 + 400; this.cam.updateProjectionMatrix();
    if (items) { const a = clockAngle(SUN_HOUR); this.sun.position.set(Math.sin(a) * 6, 5.2, Math.cos(a) * 6); this.sun.target.position.set(0, 0.6, 0); }
    else { this.sun.position.set(this.at.tgt.x - dist * 0.5, this.at.tgt.y + dist * 1.2, this.at.tgt.z + dist * 0.9); this.sun.target.position.copy(this.at.tgt); }
    /* The player stands at the front corner of the mob in focus. */
    this.player.visible = !items && !this.whole && !!f?.spot && f.state === "ready";
    if (this.player.visible && f?.spot) this.player.position.set(f.spot.x - f.w / 2 - 0.9, 0, f.spot.z + f.d / 2 + 0.4);
    this.late.settle();
    this.renderer.render(this.scene, this.cam);
    this.dirty = false; this.frames++;
    return true;
  }

  /** Where each shown model is in the picture (CSS pixels), for the keys laid over it. */
  hits(): Hit[] {
    const out: Hit[] = [], v = new THREE.Vector3(), l = this.list(), f = this.focus[this.mode];
    for (const e of this.shownSet()) {
      const y = e.holder.position.y, hw = Math.max(e.w, e.d) / 2;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, behind = false;
      for (const dx of [-hw, hw]) for (const dy of [0, e.h]) {
        v.set(e.holder.position.x + dx, y + dy, e.holder.position.z).project(this.cam);
        if (v.z > 1) behind = true;
        const px = (v.x * 0.5 + 0.5) * this.w, py = (-v.y * 0.5 + 0.5) * this.h;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      if (behind) continue;
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(this.w, x1); y1 = Math.min(this.h, y1);
      if (x1 - x0 < 6 || y1 - y0 < 6) continue;
      out.push({ id: e.m.id, name: e.m.name, x: x0, y: y0, w: x1 - x0, h: y1 - y0, focus: l[f] === e });
    }
    return out;
  }

  /** True while the browser has taken its 3D picture away. */
  get lost() { return this.care.lost(); }
  picture(): string | null { if (this.lost) return null; this.dirty = true; this.frame(0); try { return this.canvas.toDataURL("image/png"); } catch { return null; } }

  state(): FloorState {
    const l = this.list(), r = (x: number) => Math.round(x * 1000) / 1000;
    const settled = this.at.pos.distanceTo(this.goal.pos) < 1e-6;
    return {
      mode: this.mode, focus: this.focus[this.mode], focusId: l[this.focus[this.mode]]?.m.id ?? null, count: l.length, order: l.map((e) => e.m.id), lengths: l.map((e) => r(e.spot?.length ?? e.bench?.size ?? 0)),
      shown: [...this.shownSet()].map((e) => e.m.id), loaded: [...this.mobs, ...this.items].filter((e) => e.state === "ready").map((e) => e.m.id), whole: this.whole, pinned: [...this.pinned], frames: this.frames,
      cam: this.at.pos.toArray().map(r), target: this.at.tgt.toArray().map(r), dist: r(this.at.pos.distanceTo(this.at.tgt)),
      sizes: Object.fromEntries(l.filter((e) => e.state === "ready").map((e) => [e.m.id, [r(e.w), r(e.h), r(e.d)]])), arriving: this.mode === "items" && !!l[this.focus.items]?.bench && this.arriveT < (l[this.focus.items]!.bench!.seconds), lean: this.lean, settled, asked: this.asked,
    };
  }

  dispose() {
    this.gone = true;
    for (const e of [...this.mobs, ...this.items]) e.mixer?.stopAllAction();
    free(this.land); free(this.bench); free(this.player);
    this.care.stop();
    letGo(this.renderer);
  }
}
