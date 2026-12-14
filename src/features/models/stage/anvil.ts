/**
 * 🔨 ANVIL (J, 11 Dec 2026): "for small items just drop an anvil in the middle of my current sandbox and with a regular
 * view like im looking over it i should be able to interact with the model and when i walk away from the anvil the most
 * recent checked model should lay flat on top of the anvil like the physics drop, so its placed how a dropped item would
 * be … I want the anvil to stay in the sandbox and i walk up to it and right click to access models".
 *
 * One anvil stands in every sandbox. The item on it lies flat (its thinnest side up) at its game size. Looked over, it
 * lifts off and turns alone under a drag, the wheel comes nearer; left, it drops, bounces and lies. An item that is the
 * view's own model is the stage's `root` inside the anvil's holder (so its clips, parts and marks work as anywhere); the
 * sandbox's other items are loaded here and never become creatures (`guests.ts`).
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EYE } from "@/features/world/player";
import { setCharge } from "@/features/play/charge";
import { ITEMS, type HeldItem } from "@/features/play/hotbar";
import { savedSize } from "@/features/creatures/sizes";
import type { ModelStage } from "../viewer";
import { baseName, gameScale, itemKind, layAxes, nextName, onAnvil, type ItemRef } from "../anvil/items";
import { makeAnvil } from "../anvil/pixels";
import { heldKind } from "../held/fit";
import { PersonBody } from "@/features/creatures/companion/body";
import { moveShape } from "../anvil/shape";
import { bumpAnvil } from "../anvil/store";
import { faceTurn } from "@/features/play/ports";
import { Forge } from "./forge";

type OnIt = ItemRef & { pivot: THREE.Group; root: THREE.Object3D; dims: THREE.Vector3; scale: number; mixer: THREE.AnimationMixer | null };
const GRAVITY = 18, LIFT = 0.34, REACH = 4.5, LEAVE = 3;
const V = new THREE.Vector3(), Q = new THREE.Quaternion();

export class Anvil {
  readonly group = new THREE.Group();
  readonly block = makeAnvil();
  /** The item's place, turn and size in the world (the model sits in it, its middle at the holder's). */
  readonly holder = new THREE.Group();
  shelf: ItemRef[] = [];
  now: OnIt | null = null;
  /** 🔊 SOUNDEAR: blocks a figure stands higher than an item would hang, so its feet clear the anvil (0 for all else). */
  rise = 0;
  state: "lying" | "up" | "falling" = "lying";
  /** How J turned it, while it is up. */
  turn = new THREE.Quaternion();
  private lie = new THREE.Quaternion();
  private vy = 0;
  /** Where the view was before he looked it over: in Play he walks on from there. */
  private from: { p: THREE.Vector3; q: THREE.Quaternion; play: boolean } | null = null;
  private loads = new Map<string, Promise<THREE.Object3D & { animations?: THREE.AnimationClip[] }>>();
  private wanted = "";
  private filled = false;
  /** 🔨 ANVILFORGE: the smith beside it: he brings what is new, and keeps what comes off it. */
  readonly forge: Forge;
  constructor(private st: ModelStage) {
    this.group.name = "anvil_spot";
    this.holder.name = "anvil_item";
    this.group.add(this.block);
    st.scene.add(this.group, this.holder);
    st.sun.dress(this.block);
    this.forge = new Forge(st, this);
  }
  get top() { const p = this.group.position; return new THREE.Vector3(p.x, p.y + 1, p.z); }
  has(o: THREE.Object3D | null) { return !!o && this.now?.root === o; }
  /** Stands it at a spot (on its block, on the ground there). */
  placeAt(x: number, z: number) {
    const bx = Math.floor(x) + 0.5, bz = Math.floor(z) + 0.5, y = this.st.groundAt(bx, bz) ?? this.st.world?.base.y ?? 0;
    this.group.position.set(bx, y, bz);
    this.group.updateMatrixWorld(true);
    this.settle();
    this.st.sun.stale = true; this.st.dirty = true;
  }
  /** How big the item is drawn: its game size, times the size J's slider gives the view's own model. */
  private size() { return (this.now?.scale ?? 1) * (this.now && this.now.root === this.st.root ? this.st.sized : savedFor(this.now?.url)); }
  /** Half the item's height as it lies. */
  private thick() { const d = this.now?.dims; return d ? (Math.min(d.x, d.y, d.z) / 2) * this.size() : 0; }
  private settle() {
    this.holder.position.copy(this.top); this.holder.position.y += this.thick();
    this.holder.quaternion.copy(this.lie); this.holder.scale.setScalar(this.size());
    this.holder.updateMatrixWorld(true);
  }

  /** Puts a loaded model on the anvil. */
  private put(ref: ItemRef, root: THREE.Object3D, clips: THREE.AnimationClip[], own: boolean) {
    this.now?.pivot.removeFromParent();
    this.now?.mixer?.stopAllAction();
    this.swing = null;
    const kind = itemKind(ref.name, ref.url) ?? "thing";
    root.removeFromParent();
    root.position.set(0, 0, 0);
    let mixer: THREE.AnimationMixer | null = null;
    const idle = clips.find((c) => /idle|rest/i.test(c.name));
    /* at rest, as its maker left it: a gun's rest puts the flash and the spent case away */
    if (own && idle) { mixer = new THREE.AnimationMixer(root); mixer.clipAction(idle).play(); mixer.update(0); }
    /* a lantern's light shell is a solid skin over its body: put away while nothing charges it */
    if (kind === "lantern" && !(root === this.st.root && this.st.charge)) { const shells: THREE.Object3D[] = []; let body = false; root.traverse((o) => { if (!(o as THREE.Mesh).isMesh) return; if (/^(glow|swirl)/i.test(o.name)) shells.push(o); else body = true; }); if (body) for (const o of shells) o.visible = false; }
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.visible || /glow|swirl|flash|casing/i.test(m.name)) return; const b = new THREE.Box3().setFromObject(m, true); if (!b.isEmpty() && b.getSize(new THREE.Vector3()).length() > 1e-3) box.union(b); });
    if (box.isEmpty()) box.setFromObject(root);
    const dims = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group();
    pivot.name = "anvil_pivot"; pivot.position.copy(mid).negate(); pivot.add(root);
    this.holder.add(pivot);
    const d: [number, number, number] = [dims.x, dims.y, dims.z], ax = layAxes(d);
    /* its axes onto the anvil's: thinnest up, longest along the top (z), a few degrees off as a dropped thing is */
    const to = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    to[ax.up]!.set(0, 1, 0); to[ax.along]!.set(0, 0, 1); to[ax.across]!.set(1, 0, 0);
    const m4 = new THREE.Matrix4().makeBasis(to[0]!, to[1]!, to[2]!);
    if (m4.determinant() < 0) { to[ax.across]!.negate(); m4.makeBasis(to[0]!, to[1]!, to[2]!); }
    this.lie.setFromRotationMatrix(m4).premultiply(Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.22));
    this.now = { ...ref, pivot, root, dims, scale: gameScale(kind, d), mixer };
    this.st.sun.dress(root);
    if (this.state === "up") this.faceUp();
    /* it drops onto the anvil, as a thing tossed there does */
    else { this.settle(); this.holder.position.y += 0.5; this.holder.quaternion.multiply(Q.setFromAxisAngle(V.set(1, 0, 0), 0.5)); this.vy = 0; this.state = "falling"; this.st.wakeFights(); }
    this.holder.visible = true;
    this.st.sun.stale = true; this.st.dirty = true;
    bumpAnvil();
  }
  /** The turn it starts with when lifted: upright, its broad side to the eye. */
  private faceUp() {
    const d = this.now!.dims, c = this.st.camera.position, yaw = Math.atan2(c.x - this.group.position.x, c.z - this.group.position.z);
    /* 🔨 ANVILFORGE (J: "lantern is backwards its real in game orientation"): a lantern's port looks at you */
    const lantern = itemKind(this.now!.name, this.now!.url) === "lantern";
    this.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw + (lantern ? faceTurn(this.now!.url) : d.x < d.z ? Math.PI / 2 : 0));
  }

  /** 🧱 SANDROUNDS: an option of a round that is already loaded goes on (`stand.ts` keeps its clips); the anvil emptied of it. */
  bring(ref: ItemRef, root: THREE.Object3D) { this.wanted = ref.id; this.put(ref, root, [], false); }
  clear() { if (!this.now) return; this.now.pivot.removeFromParent(); this.now.mixer?.stopAllAction(); this.now = null; this.wanted = ""; this.state = "lying"; this.st.dirty = true; bumpAnvil(); }

  /** The sandbox's items now; the view's own model (when it is one) is already loaded as the stage's root. */
  async setShelf(list: ItemRef[]): Promise<string[]> {
    const was = new Set(this.shelf.map((x) => x.id)), bad: string[] = [];
    this.shelf = [...this.shelf.filter((x) => x.id === "main"), ...list];
    /* 🧱 SANDROUNDS: a round is out: its model stays on the anvil, the list is kept for after */
    if (this.now?.id.startsWith("round:")) { this.filled = true; bumpAnvil(); return bad; }
    const fresh = list.filter((x) => !was.has(x.id));
    const gone = this.now && !this.shelf.some((x) => x.id === this.now!.id && x.url === this.now!.url);
    /* the first fill never takes the view's own item off the anvil */
    const next = (this.filled || !this.now ? fresh.at(-1) : null) ?? (gone ? this.shelf.at(-1) : null);
    this.filled = true;
    if (gone && !next) { this.now!.pivot.removeFromParent(); this.now!.mixer?.stopAllAction(); this.now = null; this.state = "lying"; this.st.dirty = true; }
    if (next) await this.show(next.id).catch((e) => { bad.push(`${next.name}: ${(e as Error).message}`); });
    bumpAnvil();
    return bad;
  }
  /** This one of the shelf goes on the anvil. */
  async show(id: string): Promise<void> {
    const ref = this.shelf.find((x) => x.id === id);
    if (!ref || (this.now?.id === id && this.now.url === ref.url)) return;
    this.wanted = id;
    if (id === "main") { if (this.st.root) this.put(ref, this.st.root, [], false); return; }
    let p = this.loads.get(ref.url);
    if (!p) { p = new GLTFLoader().loadAsync(ref.url).then((g) => Object.assign(g.scene, { animations: g.animations })); p.catch(() => this.loads.delete(ref.url)); this.loads.set(ref.url, p); }
    const root = await p;
    if (this.st.disposed || this.wanted !== id || !this.shelf.some((x) => x.id === id)) return;
    this.put(ref, root, root.animations ?? [], true);
  }

  /** Look it over: it lifts off the anvil and the view leans in over it. */
  lift() {
    if (!this.now) return false;
    const st = this.st;
    if (this.state !== "up") {
      const play = !!st.flyer?.on && st.flyer.play;
      this.from = { p: st.camera.position.clone(), q: st.camera.quaternion.clone(), play };
      if (st.flyer?.on) st.land();
      if (st.follow) st.setFollow(null);
      this.state = "up";
      this.faceUp();
    }
    this.holder.visible = true;
    const at = this.top.add(new THREE.Vector3(0, LIFT, 0));
    const long = Math.max(this.now.dims.x, this.now.dims.y, this.now.dims.z) * this.size();
    const side = V.copy(st.camera.position).sub(at).setY(0); if (side.lengthSq() < 1e-4) side.set(0, 0, 1);
    side.normalize();
    st.followId = "main";
    st.controls.enabled = true;
    st.camera.near = 0.01; st.camera.updateProjectionMatrix();
    st.controls.minDistance = 0.12;
    st.controls.target.copy(at);
    st.camera.position.copy(at).addScaledVector(side, Math.max(0.45, long * 2.6)).add(new THREE.Vector3(0, Math.max(0.28, long * 1.1), 0));
    st.camera.lookAt(at);
    st.controls.update();
    st.paused = false;
    st.wakeFights(); bumpAnvil();
    return true;
  }
  /** Walk away: it drops and lies flat. In Play he stands where he stood; else the view steps back from the anvil. */
  leave(walk = true) {
    if (this.state !== "up") return;
    const st = this.st, f = this.from;
    this.state = "falling"; this.vy = 0; this.from = null;
    if (walk && f?.play) { st.camera.position.copy(f.p); st.camera.quaternion.copy(f.q); st.camera.updateMatrixWorld(); st.fly("walk"); }
    else if (walk) {
      const away = V.copy(st.camera.position).sub(this.top).setY(0); if (away.lengthSq() < 1e-4) away.set(0, 0, 1);
      st.controls.target.copy(this.top);
      st.camera.position.copy(this.top).addScaledVector(away.normalize(), 2.6).add(new THREE.Vector3(0, 1.5, 0));
      st.controls.update();
    }
    st.wakeFights(); bumpAnvil();
  }
  /** Turns the item alone: `dx`, `dy` in pixels, about the view's own up and right. */
  spin(dx: number, dy: number) {
    const cam = this.st.camera;
    this.turn.premultiply(Q.setFromAxisAngle(V.set(0, 1, 0).applyQuaternion(cam.quaternion), dx * 0.01));
    this.turn.premultiply(Q.setFromAxisAngle(V.set(1, 0, 0).applyQuaternion(cam.quaternion), dy * 0.01));
    this.st.wakeFights();
  }
  /** Nearer or further; far enough back is walking away. */
  zoom(k: number) {
    const st = this.st, t = st.controls.target, d = st.camera.position.distanceTo(t) * k;
    if (d > LEAVE) { this.leave(); return; }
    st.camera.position.sub(t).setLength(Math.max(0.14, d)).add(t);
    st.wakeFights();
  }

  /** 🎡 PARTWHEEL (J, 13 Dec: "make things buttons to press"): one of its clips, once, over its rest. */
  private once: { m: THREE.AnimationMixer; root: THREE.Object3D } | null = null;
  act(name: string) {
    const root = this.now?.root, clips = [...(root?.animations ?? []), ...(root === this.st.root ? this.st.allClips : []), ...(this.st.rounds?.cells.find((x) => x.root === root)?.shot?.clips ?? [])], c = clips.find((x) => x.name === name);
    if (!root || !c) return false;
    this.once?.m.stopAllAction();
    const m = new THREE.AnimationMixer(root), a = m.clipAction(c);
    a.setLoop(THREE.LoopOnce, 1).play();
    m.addEventListener("finished", () => { a.stop(); if (this.once?.m === m) this.once = null; });
    this.once = { m, root };
    this.st.wakeFights();
    return true;
  }

  /** 🎡 PARTWHEEL: what he rigged, going back and forth until he stops it. */
  swing: { t: number } | null = null;
  setSwing(on: boolean) { this.swing = on ? { t: 0 } : null; if (!on && this.now) moveShape(this.now.root, this.now.url, 0); this.st.wakeFights(); }

  /** Each frame: the item eases up, hangs, falls, bounces and lies; its rest clip breathes. */
  step(dt: number) {
    const n = this.now;
    if (!n) return;
    const s = this.size();
    if (Math.abs(this.holder.scale.x - s) > 1e-6) { this.holder.scale.setScalar(s); if (this.state === "lying") this.settle(); }
    if (this.state === "lying") return;
    n.mixer?.update(dt);
    if (this.swing) { this.swing.t += dt; moveShape(n.root, n.url, (1 - Math.cos(this.swing.t * 2.4)) / 2); }
    if (this.once?.root === n.root) this.once.m.update(dt); else this.once = null;
    const top = this.top, h = this.holder;
    if (this.state === "up") {
      const k = 1 - Math.exp(-dt * 12);
      h.position.lerp(top.setY(top.y + LIFT + this.rise), k);
      h.quaternion.slerp(this.turn, 1 - Math.exp(-dt * 22));
    } else {
      const floor = top.y + this.thick();
      this.vy -= GRAVITY * dt;
      h.position.x += (top.x - h.position.x) * Math.min(1, dt * 10); h.position.z += (top.z - h.position.z) * Math.min(1, dt * 10);
      h.position.y += this.vy * dt;
      h.quaternion.slerp(this.lie, 1 - Math.exp(-dt * 11));
      if (h.position.y <= floor) {
        h.position.y = floor;
        /* one frame's own pull is not a landing (a slow frame would bounce it for ever) */
        if (this.vy < -0.9 - GRAVITY * dt) this.vy = -this.vy * 0.28;
        else if (h.quaternion.angleTo(this.lie) < 0.02) { this.state = "lying"; this.settle(); bumpAnvil(); }
        else this.vy = 0;
      }
    }
    h.updateMatrixWorld(true);
    this.st.dirty = true;
  }
  /** The pointer (or the middle of the view) is on the anvil or its item: how far, or null. */
  hit(ray: THREE.Ray, far = 400): { dist: number; item: boolean; mesh: THREE.Mesh } | null {
    const rc = new THREE.Raycaster(ray.origin, ray.direction, 0, far);
    const h = rc.intersectObjects(this.holder.visible ? [this.block, this.holder] : [this.block], true).find((x) => (x.object as THREE.Mesh).isMesh && x.object.visible);
    if (!h) return null;
    let item = false;
    for (let o: THREE.Object3D | null = h.object; o; o = o.parent) if (o === this.holder) item = true;
    return { dist: h.distance, item, mesh: h.object as THREE.Mesh };
  }
}
const savedFor = (url?: string) => { const s = url ? savedSize(url) : null; return s ? Math.max(0.5, Math.min(2, s)) : 1; };

/** The view's own model is an item (it has no life of its own: it lies on the anvil). */
export function mainIsItem(this: ModelStage): boolean { return onAnvil(this.name, this.src ?? ""); }
/** The anvil of this sandbox, made the first time it is asked for; none without a world. */
export function anvilOf(this: ModelStage): Anvil | null {
  const w = this.world;
  if (!w || this.disposed) return null;
  if (!this.anvil) { this.anvil = new Anvil(this); anvilSpot.call(this); }
  return this.anvil;
}
/** In the middle of the sandbox: under the item itself, or a few steps in front of the creature there, on dry ground. */
export function anvilSpot(this: ModelStage) {
  const a = this.anvil, w = this.world;
  if (!a || !w) return;
  let x = w.base.x, z = w.base.z;
  if (!this.mainIsItem()) {
    const r = this.mainR * this.sized + 2.5;
    x += r * 0.6; z += r;
    if (this.gen && !w.water) [x, z] = this.gen.nearestDry(x, z);
  }
  a.placeAt(x, z);
}
/** The world is up and this model is an item: onto the anvil, the view over it. */
export function anvilMain(this: ModelStage) {
  const a = this.anvilOf();
  if (!a || !this.root) return;
  a.shelf = [{ id: "main", name: this.name, url: this.src ?? "" }, ...a.shelf.filter((x) => x.id !== "main")];
  void a.show("main");
  this.camera.position.copy(a.top).add(new THREE.Vector3(1.2, 1.2, 2));
  a.lift();
  const w = this.world!;
  w.look.getWorldPosition(w.last);
  w.follow = [w.last.x, w.last.y, w.last.z];
}

/* ---------------------------------------------------------------- in the hand: "someone holding and wielding the gun" */

/** The play kit's item for a model: one it knows, or one made from the file. */
export function heldFor(ref: { name: string; url: string }): HeldItem {
  const id = baseName(ref.url) || ref.name, known = ITEMS.find((i) => i.id.toLowerCase() === id.toLowerCase());
  if (known) return known;
  /* 🎭 SKINFIT: a gauntlet is worn, a ring sits on the fist, anything else is held (they all hung like lanterns) */
  const kind = heldKind(ref.name, ref.url) ?? itemKind(ref.name, ref.url) ?? "thing";
  const made: HeldItem = { id, label: ref.name, kind, url: ref.url, ...(kind === "gun" ? { take: id } : {}) };
  ITEMS.push(made);
  return made;
}
/** 1st person on an item: you stand at the anvil with it in your hand. False when there is no item to hold. */
export function holdItem(this: ModelStage, aim = false): boolean {
  const a = this.anvil, n = a?.now;
  if (!a || !n || (n.id !== "main" && this.followId !== "main")) return false;
  a.forge.finish(false); a.forge.setApart(false);
  const item = heldFor(n);
  if (item.kind === "lantern") setCharge({ view: "fp", model: item.id }); else setCharge({ view: "fp" });
  a.leave(false);
  if (this.follow) this.setFollow(null);
  if (this.flyer?.on) this.land();
  /* on the side he looked from: the smith works on the other */
  const p = a.group.position, side = new THREE.Vector3().subVectors(this.camera.position, p).setY(0);
  if (side.lengthSq() < 1e-4) side.set(0, 0, 1);
  side.normalize().multiplyScalar(2.2);
  const clear = a.forge.standAt(), x = clear?.x ?? p.x + side.x, z = clear?.z ?? p.z + side.z;
  this.camera.position.set(x, (this.groundAt(x, z) ?? p.y) + EYE, z);
  this.camera.lookAt(p.x, p.y + 1.2, p.z);
  this.camera.updateMatrixWorld();
  this.controls.target.set(p.x, p.y + 1, p.z);
  this.holding = item;
  this.fly("walk");
  /* 🔨 ANVILFORGE (J: "i need to be able to aim the gun firstly"): the sights come up at once; a right press takes over */
  this.aimNext = aim && item.kind === "gun";
  return true;
}
/** Each frame: the anvil steps, hides what is in your hand, and stands in your way. */
export function stepAnvil(this: ModelStage, dt: number) {
  const a = this.anvil;
  if (!a) return;
  const f = this.flyer, playing = !!f?.on && f.play;
  if (!playing) this.holding = null;
  a.step(Math.min(dt, 0.05));
  const held = this.holding;
  const show = !(held && a.now && heldFor(a.now).id === held.id);
  if (a.holder.visible !== show) { a.holder.visible = show; this.dirty = true; }
  a.forge.step(this.paused ? 0 : Math.min(dt, 0.1));
  if (f?.on && f.mode === "walk") {
    const P = f.player, p = a.group.position, dx = P.x - p.x, dz = P.z - p.z, R = 0.62;
    for (const o of a.forge.solids()) { const ox = P.x - o.x, oz = P.z - o.z; if (P.y - EYE < o.y + 0.95 && Math.abs(ox) < 0.8 && Math.abs(oz) < 0.8) { if (Math.abs(ox) > Math.abs(oz)) P.x = o.x + Math.sign(ox || 1) * 0.8; else P.z = o.z + Math.sign(oz || 1) * 0.8; } }
    if (P.y - EYE < p.y + 0.95 && Math.abs(dx) < R && Math.abs(dz) < R) { if (Math.abs(dx) > Math.abs(dz)) P.x = p.x + Math.sign(dx || 1) * R; else P.z = p.z + Math.sign(dz || 1) * R; }
  }
}
/** In Play, a right press with the anvil in front of you (the game's reach). */
export function anvilHere(this: ModelStage): boolean {
  const a = this.anvil;
  if (!a) return false;
  const d = new THREE.Vector3(); this.camera.getWorldDirection(d);
  return !!a.hit(new THREE.Ray(this.camera.position.clone(), d), REACH);
}

/* ------------------------------------------------------------------------------------------------- the villager by it */

const NAME_KEY = "polio.sandbox.villager.v1";
/** The stand-in person: a villager with a name (Chud first, then a new one with every sandbox). */
export function makePerson(): THREE.Group {
  /* 🧱 SANDROUNDS: one person, with arms that hold things and a day of his own (creatures/companion) */
  const body = new PersonBody(), g = body.root;
  let last: string | null = null;
  try { last = localStorage.getItem(NAME_KEY); } catch { /* this visit only */ }
  const name = nextName(last, Math.random());
  try { localStorage.setItem(NAME_KEY, name); } catch { /* this visit only */ }
  g.name = "sim_person_1_8";
  g.userData.name = name; g.userData.body = body; g.userData.head = body.head;
  return g;
}
/** What the anvil holds and how it lies (the panels, tests). */
export function anvilState(this: ModelStage) {
  const a = this.anvil;
  if (!a) return null;
  const r = (v: THREE.Vector3) => v.toArray().map((x) => Math.round(x * 1000) / 1000);
  const b = a.now ? new THREE.Box3().setFromObject(a.holder, true).getSize(new THREE.Vector3()) : null;
  return { at: r(a.group.position), item: a.now?.name ?? null, id: a.now?.id ?? null, state: a.state, y: Math.round((a.holder.position.y - a.group.position.y) * 1000) / 1000, box: b ? r(b) : null, turn: a.holder.quaternion.toArray().map((x) => Math.round(x * 1000) / 1000), shown: a.holder.visible, shelf: a.shelf.map((x) => x.id), holding: this.holding?.id ?? null, distance: Math.round(this.camera.position.distanceTo(this.controls.target) * 1000) / 1000, person: (this.world?.person.userData.name as string | undefined) ?? null, forge: a.forge.state() };
}
