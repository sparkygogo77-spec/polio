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
import { modelItem } from "@/features/play/inventory";
import { savedSize } from "@/features/creatures/sizes";
import type { ModelStage } from "../viewer";
import { gameScale, itemKind, layAxes, nextName, onAnvil, type ItemRef } from "../anvil/items";
import { isBlock, isCreatureName, isItem, isOversizedScenery, isScenery, taggedScenery, thingOf } from "@/features/creatures/behave";
import { measureFootprint } from "@/features/creatures/guest";
import { makeAnvil } from "../anvil/pixels";
import { PersonBody } from "@/features/creatures/companion/body";
import { moveShape } from "../anvil/shape";
import { bumpAnvil } from "../anvil/store";
import { faceTurn } from "@/features/play/ports";
import { slotOf } from "../anvil/forgeRules";
import { Forge } from "./forge";

type OnIt = ItemRef & { pivot: THREE.Group; root: THREE.Object3D; dims: THREE.Vector3; scale: number; mixer: THREE.AnimationMixer | null };
const GRAVITY = 18, LIFT = 0.34, REACH = 4.5, LEAVE = 3;
const V = new THREE.Vector3(), Q = new THREE.Quaternion();

/** A clip player done with: stopped, and all it kept for this model let go of. */
const endMixer = (m: THREE.AnimationMixer | null | undefined, root: THREE.Object3D) => { m?.stopAllAction(); m?.uncacheRoot(root); };
/** What a model the anvil made or loaded itself holds on the graphics card. */
function freeModel(root: THREE.Object3D) {
  const mats = new Set<THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    m.geometry?.dispose(); m.skeleton?.dispose();
    if (m.material) for (const x of [m.material].flat()) mats.add(x);
  });
  for (const x of mats) { for (const t of Object.values(x)) if (t instanceof THREE.Texture && t !== (x as THREE.MeshStandardMaterial).envMap) t.dispose(); x.dispose(); } /* what metal mirrors is shared */
}
const ease = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
const pulls: [RegExp, number, number, number][] = [
  [/mag|drum|clip|cell/, 0, -.29, 0], [/sight|scope|optic|iron|carry/, 0, .27, 0],
  [/stock|butt/, -.3, 0, 0], [/muzzle|comp|suppressor|flash/, .34, 0, 0],
  [/barrel|handguard|forend|shroud|rail|pump/, .18, .06, 0], [/grip|trigger|handle/, -.08, -.22, 0],
  [/bolt|slide|charging|latch|cylinder/, 0, 0, .21], [/fin|coil|dial|wire|cable/, 0, .14, .12],
];

type FloatPart = {
  node: THREE.Object3D; pull: THREE.Vector3; pivot: THREE.Vector3; mag: boolean;
  base: THREE.Vector3; rotation: THREE.Quaternion; last: THREE.Vector3; spun: THREE.Quaternion;
};

/** Additive transforms. Remove our last frame before mixers sample the next one. */
export class AttachmentFloat {
  private parts: FloatPart[] = [];
  private phase = 0;
  private angle = 0;
  private applied = false;
  open = false;
  spin = true;

  constructor(root: THREE.Object3D, span: number) {
    root.updateWorldMatrix(true, true);
    const collect = (node: THREE.Object3D) => {
      const name = node.name.toLowerCase(), slot = slotOf(name);
      const match = pulls.find(([re]) => re.test(name));
      if (!slot && !match) { node.children.forEach(collect); return; }
      const pull = slot ? new THREE.Vector3(...slot.pull) : new THREE.Vector3(match![1], match![2], match![3]);
      // Convert a gun-space vector through the parent, including import scale.
      const relative = new THREE.Matrix4().copy(node.parent!.matrixWorld).invert().multiply(root.matrixWorld);
      pull.multiplyScalar(span).applyMatrix3(new THREE.Matrix3().setFromMatrix4(relative));
      const bounds = new THREE.Box3().setFromObject(node);
      const pivot = bounds.isEmpty() ? new THREE.Vector3() : node.worldToLocal(bounds.getCenter(new THREE.Vector3()));
      this.parts.push({ node, pull, pivot, mag: match === pulls[0],
        base: new THREE.Vector3(), rotation: new THREE.Quaternion(), last: new THREE.Vector3(), spun: new THREE.Quaternion() });
    };
    root.children.forEach(collect);
  }

  undo() {
    if (!this.applied) return;
    for (const p of this.parts) {
      if (p.node.position.equals(p.last)) p.node.position.copy(p.base);
      if (p.node.quaternion.equals(p.spun)) p.node.quaternion.copy(p.rotation);
    }
    this.applied = false;
  }

  step(dt: number, magOut = 0) {
    this.undo();
    const was = ease(this.phase);
    this.phase = THREE.MathUtils.clamp(this.phase + (this.open ? dt : -dt) / .78, 0, 1);
    if (!this.phase) this.angle = 0;
    if (!this.phase && !magOut) return;
    const amount = ease(this.phase);
    if (this.spin && this.open) this.angle += dt * amount * 1.45;
    if (!this.open && was) this.angle = (THREE.MathUtils.euclideanModulo(this.angle + Math.PI, 2 * Math.PI) - Math.PI) * amount / was;
    const spin = this.angle;
    for (const p of this.parts) {
      const { node, pivot } = p;
      p.base.copy(node.position); p.rotation.copy(node.quaternion);
      node.position.addScaledVector(p.pull, amount + (p.mag ? magOut : 0));
      // Keep an off-centre mesh turning about its own midpoint.
      node.position.add(V.copy(pivot).multiply(node.scale).applyQuaternion(p.rotation));
      node.rotateY(spin);
      node.position.sub(V.copy(pivot).multiply(node.scale).applyQuaternion(node.quaternion));
      p.last.copy(node.position); p.spun.copy(node.quaternion);
    }
    this.applied = true;
  }
}

type PreviewStage = "center" | "float" | "reload" | "drop" | "pickup";
type Preview = {
  stage: PreviewStage; time: number; paused: boolean; reload?: THREE.AnimationClip;
  center: THREE.Vector3; ground: THREE.Vector3; held: THREE.Vector3; baseline: THREE.Quaternion;
  camera: THREE.Vector3; target: THREE.Vector3;
};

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
  /** The file that goes with `wanted`: an item can keep its id and get a new file. */
  private wantedUrl = "";
  /** Goes up each time something else is asked for: a load that began under an older number is too late. */
  private asks = 0;
  /** Counts the drops: one still loading when another is thrown is not the one that lands. */
  private drops = 0;
  /** A drop is still loading, and `ground` is its spot: whatever else is asked for meanwhile goes on the anvil, not there. */
  private inAir = false;
  private disposed = false;
  /** Nothing more goes on: the anvil closed, or its view did. */
  private get closed() { return this.disposed || this.st.disposed; }
  private rc = new THREE.Raycaster();
  /** The models it loaded itself. */
  private mine = new Set<THREE.Object3D>();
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
  get top() { if (this.ground) return this.ground.clone(); const p = this.group.position; return new THREE.Vector3(p.x, p.y + 1, p.z); }
  /** 💍 ITEMFIX (J: "it should be droppable and viewable in the 3d view off the ground"): where it lies when you dropped
   *  it (Q) on the ground, instead of the anvil's top; null: on the anvil. */
  ground: THREE.Vector3 | null = null;
  /** When it was dropped (ms): you pick it up by walking onto it, not the moment it leaves your hand. */
  droppedAt = 0;
  /** 💍 ITEMFIX: out of your hand onto the ground at `spot`, tossed from `from`: it flies, lands, bounces and lies. */
  async dropOn(spot: THREE.Vector3, ref: ItemRef, from: THREE.Vector3): Promise<boolean> {
    if (this.closed) return false;
    const drop = ++this.drops;
    this.inAir = false;
    if (this.state === "up") this.leave(false);
    const had = this.shelf.find((x) => x.url === ref.url) ?? (this.now?.url === ref.url ? { id: this.now.id, name: this.now.name, url: this.now.url } : null);
    const use = had ?? ref;
    /* the same id with a new file takes the old one's place, or `show` would find the old file */
    if (!had) this.shelf = [...this.shelf.filter((x) => x.id !== use.id), use];
    this.ground = spot.clone();
    this.droppedAt = performance.now();
    if (this.now?.url !== use.url || this.now?.id !== use.id) {
      /* it may have loaded too late: the room closed, another thrown since (the ground is that one's now), or something else put on */
      const showing = this.show(use.id).then(() => false, () => true), ask = this.asks;
      this.inAir = true;
      const failed = await showing;
      if (this.closed || drop !== this.drops) return false;
      this.inAir = false;
      /* the ask too, not only the file: this one, another, then this one again is a new ask, and not this drop's */
      if (failed || ask !== this.asks || this.wanted !== use.id || this.wantedUrl !== use.url || !this.now || this.now.id !== use.id || this.now.url !== use.url) { this.ground = null; return false; }
    } else this.want(use.id, use.url); /* one still loading does not take its place */
    this.holder.position.copy(from);
    this.holder.visible = true;
    this.vy = 3.2; this.state = "falling";
    this.st.wakeFights(); bumpAnvil();
    return true;
  }
  /** 💍 ITEMFIX: picked up off the ground: it is in your hand again (the anvil keeps it, hidden while held). */
  pickUp() { this.ground = null; this.state = "lying"; this.settle(); bumpAnvil(); }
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
    if (this.closed) return;
    this.stopPreview();
    if (this.once?.root !== root) this.endOnce();
    if (this.now) { this.now.pivot.removeFromParent(); endMixer(this.now.mixer, this.now.root); }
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
    /* Anti-black-metal guard: when high-metalness PBR guns load without an active envMap, clamp metalness so they never crush to pitch black. */
    if (!this.st.scene.environment) {
      root.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (!m) return;
        for (const mat of Array.isArray(m) ? m : [m]) {
          if (mat instanceof THREE.MeshStandardMaterial && !mat.envMap && mat.metalness > 0.42) {
            mat.metalness = 0.34;
            mat.roughness = Math.max(0.32, mat.roughness);
            mat.needsUpdate = true;
          }
        }
      });
    }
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
  bring(ref: ItemRef, root: THREE.Object3D) { if (this.closed) return; this.want(ref.id, ref.url); this.put(ref, root, [], false); }
  clear() { if (!this.now) return; this.takeOff(); this.want("", ""); this.state = "lying"; this.st.dirty = true; bumpAnvil(); }

  /** This file for this item is what goes on now. Asked for again while it loads, it is still the same ask. */
  private want(id: string, url: string) {
    if (this.wanted === id && this.wantedUrl === url) return;
    this.wanted = id; this.wantedUrl = url; this.asks++;
    if (this.inAir) { this.inAir = false; this.ground = null; }
  }
  /** A model that came too late: kept for later while the shelf still has its file, else let go of. One that was ever on the anvil stays. */
  private tooLate(url: string, p: Promise<THREE.Object3D>, root: THREE.Object3D) {
    if (this.disposed || root.parent || this.wantedUrl === url || this.loads.get(url) !== p || this.shelf.some((x) => x.url === url)) return;
    this.loads.delete(url); this.mine.delete(root); freeModel(root);
  }

  /** What is on it comes off, its clips ended. */
  private takeOff() {
    this.stopPreview(); this.endOnce();
    if (this.now) { this.now.pivot.removeFromParent(); endMixer(this.now.mixer, this.now.root); }
    this.now = null;
  }

  /** The sandbox's items now; the view's own model (when it is one) is already loaded as the stage's root. */
  async setShelf(list: ItemRef[]): Promise<string[]> {
    const was = new Set(this.shelf.map((x) => x.id)), bad: string[] = [];
    this.shelf = [...this.shelf.filter((x) => x.id === "main"), ...list];
    this.st.playKit()?.syncShelf(this.shelf.map(heldFor));
    /* 🧱 SANDROUNDS: a round is out: its model stays on the anvil, the list is kept for after */
    if (this.now?.id.startsWith("round:")) { this.filled = true; bumpAnvil(); return bad; }
    const fresh = list.filter((x) => !was.has(x.id));
    const gone = this.now && !this.shelf.some((x) => x.id === this.now!.id && x.url === this.now!.url);
    /* the first fill never takes the view's own item off the anvil */
    /* the one still loading got a new file: that one goes on instead */
    const waits = !!this.wanted && (this.now?.id !== this.wanted || this.now.url !== this.wantedUrl);
    const swapped = waits ? this.shelf.find((x) => x.id === this.wanted && x.url !== this.wantedUrl) : null;
    const next = (this.filled || !this.now ? fresh.at(-1) : null) ?? swapped ?? (gone ? this.shelf.at(-1) : null);
    this.filled = true;
    if (gone && !next) { this.takeOff(); this.state = "lying"; this.st.dirty = true; }
    if (next) await this.show(next.id).catch((e) => { bad.push(`${next.name}: ${(e as Error).message}`); });
    bumpAnvil();
    return bad;
  }
  /** This one of the shelf goes on the anvil. */
  async show(id: string): Promise<void> {
    const ref = this.shelf.find((x) => x.id === id);
    if (!ref || this.closed) return;
    this.want(id, ref.url); /* also when it is on already: one still loading does not take its place */
    if (this.now?.id === id && this.now.url === ref.url) return;
    if (id === "main") { if (this.st.root) this.put(ref, this.st.root, [], false); return; }
    const ask = this.asks;
    let p = this.loads.get(ref.url);
    if (!p) { p = new GLTFLoader().loadAsync(ref.url).then((g) => { if (this.disposed) freeModel(g.scene); else this.mine.add(g.scene); return Object.assign(g.scene, { animations: g.animations }); }); p.catch(() => this.loads.delete(ref.url)); this.loads.set(ref.url, p); }
    const root = await p;
    /* before `put`, which takes the last one off and moves the holder: still this ask, for this file, in an open room */
    if (this.closed || ask !== this.asks || this.wantedUrl !== ref.url || !this.shelf.some((x) => x.id === id && x.url === ref.url)) { this.tooLate(ref.url, p, root); return; }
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
    this.stopPreview();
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
  private floats?: AttachmentFloat;
  private preview?: Preview;
  spinParts = true;
  previewPause = 1;
  get previewStage() { return this.preview?.stage; }
  get previewPaused() { return !!this.preview?.paused; }
  get floating() { return !!this.floats?.open; }

  floatAttachments(open: boolean) {
    const n = this.now;
    if (!n || this.state !== "up") return;
    if (this.forge.isApart) this.forge.setApart(false);
    this.floats ??= new AttachmentFloat(n.root, Math.max(n.dims.x, n.dims.y, n.dims.z));
    this.floats.open = open;
    this.st.wakeFights(); bumpAnvil();
  }
  togglePartSpin() { this.spinParts = !this.spinParts; this.st.wakeFights(); bumpAnvil(); }
  pausePreview() {
    if (!this.preview) return;
    this.preview.paused = !this.preview.paused;
    this.st.wakeFights(); bumpAnvil();
  }
  startPreview() {
    const n = this.now;
    if (!n || this.state !== "up" || this.preview) return;
    this.forge.finish(false);
    this.floatAttachments(false);
    this.endOnce();
    if (this.swing) this.setSwing(false);
    const st = this.st, center = this.top.add(new THREE.Vector3(0, LIFT + this.rise, 0));
    const toward = st.camera.position.clone().sub(center).setY(0).normalize();
    const ground = center.clone().addScaledVector(toward, 1.1);
    ground.y = (st.groundAt(ground.x, ground.z) ?? this.group.position.y) + this.thick();
    const held = ground.clone().addScaledVector(toward, -.22);
    held.y += 1.34;
    this.preview = { stage: "center", time: 0, paused: false, center, ground, held, baseline: this.turn.clone(),
      reload: this.clips().find(c => /reload/i.test(c.name)), camera: st.camera.position.clone(), target: st.controls.target.clone() };
    bumpAnvil();
  }
  stopPreview() {
    this.floats?.undo(); this.floats = undefined;
    const p = this.preview;
    if (!p) return;
    this.endOnce();
    this.holder.position.copy(p.center); this.holder.quaternion.copy(p.baseline);
    this.turn.copy(p.baseline);
    this.st.camera.position.copy(p.camera); this.st.controls.target.copy(p.target); this.st.controls.update();
    this.preview = undefined;
    this.st.dirty = true; bumpAnvil();
  }

  private advancePreview(p: Preview, dt: number) {
    const h = this.holder, pause = this.previewPause, t = p.time += dt;
    const next = (stage: PreviewStage) => { p.stage = stage; p.time = 0; bumpAnvil(); };
    let magOut = 0;
    switch (p.stage) {
      case "center":
        if (t >= pause + .8) { this.floatAttachments(true); next("float"); }
        break;
      case "float":
        if (t >= 4.9 && this.floating) this.floatAttachments(false);
        if (t >= 5.75 + pause) {
          if (p.reload) this.act(p.reload.name);
          next("reload");
        }
        break;
      case "reload": {
        const duration = p.reload?.duration || 1.6;
        if (!p.reload) {
          magOut = Math.sin(Math.PI * ease(t / duration));
          h.quaternion.copy(p.baseline); h.rotateZ(.24 * magOut);
        }
        if (t >= duration + pause) next("drop");
        break;
      }
      case "drop": {
        // Clear the block before accelerating downward, with a small landing bounce.
        const fall = THREE.MathUtils.clamp((t - .36) / .43, 0, 1);
        h.position.lerpVectors(p.center, p.ground, ease(t / .68));
        h.position.y = THREE.MathUtils.lerp(p.center.y, p.ground.y, fall * fall)
          + .055 * Math.sin(Math.PI * THREE.MathUtils.clamp((t - .79) / .18, 0, 1));
        h.quaternion.slerpQuaternions(p.baseline, this.lie, ease(t / .79));
        if (t >= 1 + pause) next("pickup");
        break;
      }
      case "pickup": {
        const rise = ease(t / 1.05), back = ease((t - 1.05 - pause) / .92);
        h.position.lerpVectors(p.ground, p.held, rise).lerp(p.center, back);
        h.position.y += .09 * Math.sin(Math.PI * rise);
        Q.copy(p.baseline).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.15, -.58, .13)));
        h.quaternion.slerpQuaternions(this.lie, Q, rise).slerp(p.baseline, back);
        if (back === 1) { this.stopPreview(); return 0; }
        break;
      }
    }
    // Track the drop at the current zoom, returning the exact orbit on Stop.
    if (p.stage === "drop" || p.stage === "pickup") {
      const delta = V.copy(h.position).sub(p.center);
      this.st.camera.position.copy(p.camera).add(delta);
      this.st.controls.target.copy(p.target).add(delta);
      this.st.controls.update();
    }
    return magOut;
  }
  private clips() {
    const root = this.now?.root;
    return [...(root?.animations ?? []), ...(root === this.st.root ? this.st.allClips : []),
      ...(this.st.rounds?.cells.find(x => x.root === root)?.shot?.clips ?? [])];
  }

  private once: { m: THREE.AnimationMixer; root: THREE.Object3D; done: () => void } | null = null;
  private endOnce() {
    const o = this.once;
    if (!o) return;
    this.once = null;
    o.m.removeEventListener("finished", o.done); endMixer(o.m, o.root);
  }
  act(name: string) {
    const root = this.now?.root, c = this.clips().find((x) => x.name === name);
    if (!root || !c) return false;
    this.endOnce();
    const m = new THREE.AnimationMixer(root), a = m.clipAction(c);
    a.setLoop(THREE.LoopOnce, 1).play();
    const done = () => { if (this.once?.m === m) this.endOnce(); };
    m.addEventListener("finished", done);
    this.once = { m, root, done };
    this.st.wakeFights();
    return true;
  }

  /** 🎡 PARTWHEEL: what he rigged, going back and forth until he stops it. */
  swing: { t: number } | null = null;
  setSwing(on: boolean) { this.swing = on ? { t: 0 } : null; if (!on && this.now) moveShape(this.now.root, this.now.url, 0); this.st.wakeFights(); }

  /** Each frame: the item eases up, hangs, falls, bounces and lies; its rest clip breathes. */
  step(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const n = this.now;
    if (!n) return;
    const s = this.size();
    if (Math.abs(this.holder.scale.x - s) > 1e-6) { this.holder.scale.setScalar(s); if (this.state === "lying") this.settle(); }
    if (this.state === "lying") return;
    if (this.previewPaused) return;
    this.floats?.undo();
    n.mixer?.update(dt);
    if (this.swing) { this.swing.t += dt; moveShape(n.root, n.url, (1 - Math.cos(this.swing.t * 2.4)) / 2); }
    if (this.once?.root === n.root) this.once.m.update(dt); else this.endOnce();
    const top = this.top, h = this.holder;
    if (this.state === "up") {
      if (this.forge.isApart && this.floats) this.stopPreview();
      const k = 1 - Math.exp(-dt * 12);
      h.position.lerp(top.setY(top.y + LIFT + this.rise), k);
      h.quaternion.slerp(this.turn, 1 - Math.exp(-dt * 22));
      const magOut = this.preview ? this.advancePreview(this.preview, dt) : 0;
      if (this.floats) {
        this.floats.spin = this.spinParts;
        this.floats.step(dt, magOut);
      }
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
    if (this.disposed) return null;
    const rc = this.rc;
    rc.set(ray.origin, ray.direction); rc.far = far;
    const h = rc.intersectObjects(this.holder.visible ? [this.block, this.holder] : [this.block], true).find((x) => (x.object as THREE.Mesh).isMesh && x.object.visible);
    if (!h) return null;
    let item = false;
    for (let o: THREE.Object3D | null = h.object; o; o = o.parent) if (o === this.holder) item = true;
    return { dist: h.distance, item, mesh: h.object as THREE.Mesh };
  }
  /**
   * Closed with its view: clips and previews ended, the forge put away, its block and the models it loaded freed. The
   * view's own model, or a round's, is not the anvil's: it goes back into the scene, for whoever owns it to free.
   */
  dispose() {
    if (this.disposed) return;
    const on = this.now?.root ?? null;
    /* the forge first: it takes its glow off the model and shows the parts it still owed */
    this.forge.dispose();
    this.swing = null; this.takeOff();
    this.disposed = true;
    this.group.removeFromParent(); this.holder.removeFromParent();
    this.loads.clear(); this.want("", ""); this.ground = null; this.from = null; this.state = "lying";
    freeModel(this.block);
    if (on && !this.mine.has(on)) this.st.scene.add(on);
    for (const o of this.mine) freeModel(o);
    this.mine.clear();
  }
}
const savedFor = (url?: string) => { const s = url ? savedSize(url) : null; return s ? Math.max(0.5, Math.min(2, s)) : 1; };

const rootFootprint = new WeakMap<THREE.Object3D, [number, number, number]>();
function mainOversizedScenery(name: string, src: string, root: THREE.Object3D | null): boolean {
  if (!root || isCreatureName(name, src) || thingOf(name, src) !== null) return false;
  let dims = rootFootprint.get(root);
  if (!dims) { dims = measureFootprint(root); rootFootprint.set(root, dims); }
  return isOversizedScenery(name, src, dims[0], dims[2]);
}

/** The view's own model is an item (it has no life of its own: it lies on the anvil). */
export function mainIsItem(this: ModelStage): boolean { return mainIsScenery.call(this) || onAnvil(this.name, this.src ?? "") || mainIsBlock.call(this) || isItem(this.name, this.src ?? ""); }
/** 🏙️ CITY96: the view's own model is architecture (a floating city): by its name, file, GLB tag, or oversized footprint (>= 5.5 m). It has no life
 *  and is no item: it keeps its own loop where it stands, and never goes on the anvil. */
export function mainIsScenery(this: ModelStage): boolean { return isScenery(this.name, this.src ?? "") || taggedScenery(this.root as never) || mainOversizedScenery(this.name, this.src ?? "", this.root); }
/** 💍 ITEMFIX (J: "it thinks my gold blcok is nesting"): the view's own model is a block: no mind, placed as a block. */
export function mainIsBlock(this: ModelStage): boolean { return isBlock(this.name, this.src ?? ""); }
/** 💍 ITEMFIX: the world is up and this model is a block: one block big, square in its cell on the ground, still. */
export function blockMain(this: ModelStage) {
  const root = this.root, w = this.world;
  if (!root || !w) return;
  this.mixer?.stopAllAction();
  root.quaternion.identity(); root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), long = Math.max(size.x, size.y, size.z);
  if (long > 1e-4) root.scale.multiplyScalar(1 / long);
  root.updateMatrixWorld(true);
  box.setFromObject(root);
  const x = Math.floor(w.base.x) + 0.5, z = Math.floor(w.base.z) + 0.5, g = Math.round(this.groundAt(x, z) ?? box.min.y);
  const mid = box.getCenter(new THREE.Vector3());
  root.position.x += x - mid.x; root.position.z += z - mid.z; root.position.y += g - box.min.y;
  root.updateMatrixWorld(true);
  w.base.copy(root.position);
  w.look.getWorldPosition(w.last);
  w.follow = [x, g + 0.5, z];
  this.controls.target.set(x, g + 0.5, z);
  this.camera.position.set(x + 2.2, g + 1.8, z + 2.6);
  this.controls.update();
  this.anvilOf();
  this.dirty = true;
}
/** 💍 ITEMFIX: the block cells the sandbox's block models fill (the view's own and its guests'), lowest corners. */
export function blockCells(this: ModelStage): [number, number, number][] {
  const out: [number, number, number][] = [];
  const w = this.world;
  if (w && this.root && mainIsBlock.call(this)) out.push([Math.floor(this.root.position.x), Math.round(new THREE.Box3().setFromObject(this.root).min.y), Math.floor(this.root.position.z)]);
  for (const g of this.guests) if (g.block) out.push(g.cell());
  return out;
}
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
export function heldFor(ref: { name: string; url: string }) {
  return modelItem(ref) ?? { id: ref.url, label: ref.name, kind: "thing" as const, url: ref.url };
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
/** 💍 ITEMFIX (J: "it should be droppable"): Q in Play: what is in your hand goes on the ground in front of you, as a
 *  dropped item; right click it to look it over. False when nothing can be dropped. */
export function dropHeld(this: ModelStage): boolean {
  const f = this.flyer, kit = f?.kit;
  if (!f?.on || !f.play || !kit) return false;
  const held = kit.hotbar.held;
  if (!held.url || held.kind === "hand" || held.kind === "block" || held.kind === "power") return false;
  const a = this.anvilOf();
  if (!a) return false;
  /* from your own eyes, the way you face (in third person the camera is behind you) */
  const P = f.player, d = f.dir().setY(0);
  if (d.lengthSq() < 1e-4) d.set(0, 0, -1);
  d.normalize();
  const eye = new THREE.Vector3(P.x, P.y, P.z), x = eye.x + d.x * 1.7, z = eye.z + d.z * 1.7, y = this.groundAt(x, z) ?? f.feet;
  const from = eye.clone().addScaledVector(d, 0.45).add(new THREE.Vector3(0, -0.35, 0));
  kit.attack(false); kit.hotbar.drop(); kit.setItem(kit.hotbar.held);
  this.holding = null;
  void a.dropOn(new THREE.Vector3(x, y, z), { id: `drop:${held.id}`, name: held.label, url: held.url }, from);
  return true;
}
/** Each frame: the anvil steps, hides what is in your hand, and stands in your way. */
export function stepAnvil(this: ModelStage, dt: number) {
  const a = this.anvil;
  if (!a) return;
  const f = this.flyer, playing = !!f?.on && f.play;
  if (!playing) this.holding = null;
  // A dropped model stays on the ground until explicitly equipped, even when walked over.
  const held = playing ? f?.kit?.hotbar.held : null;
  if (a.ground && held?.url && held.url === a.now?.url) a.pickUp();
  a.step(Math.min(dt, 0.05));
  const show = !(held?.url && held.url === a.now?.url);
  if (a.holder.visible !== show) { a.holder.visible = show; this.dirty = true; }
  a.forge.step(this.paused || a.previewPaused ? 0 : Math.min(dt, 0.1));
  if (f?.on && f.mode === "walk") {
    const P = f.player, p = a.group.position, dx = P.x - p.x, dz = P.z - p.z, R = 0.62, feet = f.feet;
    for (const o of a.forge.solids()) { const ox = P.x - o.x, oz = P.z - o.z; if (feet < o.y + 0.95 && Math.abs(ox) < 0.8 && Math.abs(oz) < 0.8) { if (Math.abs(ox) > Math.abs(oz)) P.x = o.x + Math.sign(ox || 1) * 0.8; else P.z = o.z + Math.sign(oz || 1) * 0.8; } }
    if (feet < p.y + 0.95 && Math.abs(dx) < R && Math.abs(dz) < R) { if (Math.abs(dx) > Math.abs(dz)) P.x = p.x + Math.sign(dx || 1) * R; else P.z = p.z + Math.sign(dz || 1) * R; }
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
