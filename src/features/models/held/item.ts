/** 🎭 SKINFIT: a held model, opened once and given out as copies (one for each view), with where the hands go on it. */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { faceTurn } from "@/features/play/ports";
import { Shot } from "@/features/sandrounds/shot";
import { reloadShakeOffset } from "./handling";
import { isEffect, partName } from "@/features/sandrounds/rules";

import { groupOf, slotOf } from "@/features/models/anvil/forgeRules";
import { boltSpans, withHandNames, type Span } from "./handNames";
import { boltReach, moveBlend, workSpan } from "@/features/play/handMoves";
import { PoseCarry } from "@/features/creatures/blend";
import { gunFit, heldKind, isGlowPart, type Box, type GunFit, type HeldKind, type V3 } from "./fit";

export type HeldModel = { url: string; kind: HeldKind; scene: THREE.Object3D; clips: THREE.AnimationClip[]; all: THREE.Box3; gun: GunFit | null; /** the wrist of a glove, up its own length */ wrist: number; /** copies of it in use */ refs?: number; /** no longer kept open: freed once no copy uses it */ evicted?: boolean };

const V = new THREE.Vector3();
const flat = (b: THREE.Box3): Box => ({ min: b.min.toArray() as V3, max: b.max.toArray() as V3 });
/** 🎛 SANDGUN: a laser's path or a light's rays (`a_beam*`, `a_glow*`) are no part of the gun's size: counted, a gun with one
 *  was measured near twice as long and drawn half as big in the hand ("im not sure if the gun got smaller in the biulder"). */
function inBeam(o: THREE.Object3D): boolean { for (let x: THREE.Object3D | null = o; x; x = x.parent) if (/^a_(beam|glow)/i.test(x.name)) return true; return false; }
/** The parts' boxes as the model rests, in its own space. A gun's grip and magazine are told from its part names. */
export function measure(root: THREE.Object3D, counts: (o: THREE.Object3D) => boolean = () => true): { all: THREE.Box3; parts: Record<string, Box> } {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), all = new THREE.Box3(), boxes = new Map<string, THREE.Box3>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !counts(m)) return;
    const b = new THREE.Box3().setFromObject(m, true).applyMatrix4(inv);
    if (b.isEmpty()) return;
    const p = partName(m.name), had = boxes.get(p);
    if (b.getSize(V).length() > 1e-3) { if (had) had.union(b); else boxes.set(p, b.clone()); if (!isEffect(m.name) && !/^(hot|streak|cover)/i.test(m.name) && !inBeam(m)) all.union(b); }
  });
  if (all.isEmpty()) all.setFromObject(root).applyMatrix4(inv);
  return { all, parts: Object.fromEntries([...boxes].map(([k, b]) => [k, flat(b)])) };
}

/** The groups whose own box counts (a node of many materials carries its name on the group, not on its meshes). */
const NAMED = /^(sight_front|sight_rear|front_sight|rear_sight|barrel|slide|trigger|grip|mag|magazine|handguard)$/;
/** A gun's boxes with the parts taken off left out, in its own space, and the box of what is on its muzzle. Null for a gun with nothing that comes off. */
export function shownBoxes(root: THREE.Object3D): { all: Box; parts: Record<string, Box>; can: Box | null } | null {
  let slots = false;
  root.traverse((o) => { slots ||= !!slotOf(o.name); });
  if (!slots) return null;
  const worn = (o: THREE.Object3D) => {
    if (o.name.startsWith("__")) return false;
    for (let x: THREE.Object3D | null = o; x && x !== root.parent; x = x.parent) if (!x.visible && slotOf(x.name)) return false;
    return true;
  };
  const { all, parts } = measure(root, worn), inv = root.matrixWorld.clone().invert(), can = new THREE.Box3();
  root.traverse((o) => {
    const name = o.name.toLowerCase().replace(/^g_/, ""), slot = slotOf(o.name), onMuzzle = !!slot && groupOf(slot.slot) === "muzzle";
    if (!NAMED.test(name) && !onMuzzle) return;
    const b = new THREE.Box3(), one = new THREE.Box3(), rel = new THREE.Matrix4();
    o.traverse((c) => {
      const m = c as THREE.Mesh, at = m.isMesh && worn(m) && !(onMuzzle && (isEffect(m.name) || inBeam(m))) ? m.geometry.attributes.position as THREE.BufferAttribute | undefined : undefined;
      if (at) b.union(preciseBox(at, rel.multiplyMatrices(inv, m.matrixWorld), one));
    });
    if (b.isEmpty()) return;
    if (onMuzzle) can.union(b); else parts[name] = flat(b);
  });
  return { all: flat(all), parts, can: can.isEmpty() ? null : flat(can) };
}
function preciseBox(at: THREE.BufferAttribute, by: THREE.Matrix4, out: THREE.Box3) {
  out.makeEmpty();
  for (let i = 0; i < at.count; i++) out.expandByPoint(V.fromBufferAttribute(at, i).applyMatrix4(by));
  return out;
}

/** 💍 RINGTEN2: a ring's glow parts add their light to what is behind them (no grey film, never hiding the ring), keep their
 *  green out of the tone curve and cast no shadow. Copies share these materials. */
function addedLight(scene: THREE.Object3D) {
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !isGlowPart(o.name)) return;
    m.material = ([m.material].flat() as THREE.Material[]).map((x) => { const c = x.clone(); c.transparent = true; c.blending = THREE.AdditiveBlending; c.depthWrite = false; c.toneMapped = false; return c; })[0]!;
    m.castShadow = false; m.renderOrder = 2;
  });
}
/** 💍 RINGREDO: a ring's or lantern's light colour, carried as the position of its empty `fx_tint` node (0..1 red, green, blue); null when it has none. */
export function lightTint(root: THREE.Object3D | null | undefined): THREE.Color | null {
  const n = root?.getObjectByName("fx_tint");
  return n ? new THREE.Color(n.position.x, n.position.y, n.position.z) : null;
}
/** A ring's own light now: its `fx_light` node's x scale (null when it has none). */
export function ringLevel(root: THREE.Object3D | null | undefined): number | null {
  const n = root?.getObjectByName("fx_light");
  return n ? n.scale.x : null;
}

const open = new Map<string, Promise<HeldModel>>();
/** Frees an evicted model's shapes, materials and pictures, once no copy uses them (copies share them). */
function freeUnused(m: HeldModel) {
  if (!m.evicted || (m.refs ?? 0) > 0) return;
  m.scene.traverse((o) => {
    const x = o as THREE.Mesh;
    x.geometry?.dispose();
    for (const mt of [x.material].flat() as THREE.MeshStandardMaterial[]) if (mt) { for (const t of [mt.map, mt.metalnessMap, mt.roughnessMap, mt.emissiveMap, mt.normalMap]) t?.dispose(); mt.dispose(); }
  });
}
/** Opens a model (the last eight stay open, so stepping back and forth is instant; an older one still in use is freed when its last copy goes). */
export function loadHeld(url: string, name: string): Promise<HeldModel> {
  let p = open.get(url);
  if (p) { open.delete(url); open.set(url, p); return p; }
  p = new GLTFLoader().loadAsync(url).then((g) => {
    const kind = heldKind(name, url) ?? "thing", scene = g.scene as THREE.Object3D, rest = new Shot(scene, g.animations);
    // Frame the deployed shape in the standalone pane. Its idle pose fits on one knuckle.
    if (kind === "ring" && scene.getObjectByName("cast_axis") && rest.play("ring_fire")) {
      rest.seek((rest.clock()?.long ?? 0) * 0.43);
    }
    const { all, parts } = measure(scene);
    if (kind === "ring") addedLight(scene);
    const hand = scene.getObjectByName("h_hand");
    rest.dispose();
    return { url, kind, scene, clips: g.animations, all, gun: kind === "gun" ? gunFit(flat(all), parts) : null, wrist: hand ? hand.getWorldPosition(new THREE.Vector3()).y : all.min.y + (all.max.y - all.min.y) * 0.4 };
  });
  p.catch(() => open.delete(url));
  open.set(url, p);
  while (open.size > 8) { const [k, old] = open.entries().next().value!; open.delete(k); void old.then((m) => { m.evicted = true; freeUnused(m); }, () => {}); }
  return p;
}

/** Active bolt/slide/charging-handle hand target, in model space. */
export type BoltWork = { side: "right" | "left"; amount: number; point: THREE.Vector3 };

/* Follow's scratch, used within one call and never handed out: what it returns is always the caller's own. */
const REF = new THREE.Matrix4(), REL = new THREE.Matrix4(), TURN = new THREE.Quaternion(), AT = new THREE.Vector3(), HOME = new THREE.Vector3();
/** Where points of a gun are while its own clip plays: the hands go with it.
 *  `dirty`: pass false when the root's world matrices, its parents' and its parts', are already up to date. */
export class Follow {
  private bolt: THREE.Object3D | null;
  private magShift = 0;
  private boltShift = 0;
  proceduralReload(p: number) {
    if (!p && !this.magShift && !this.boltShift) return;
    const { mag, rack } = reloadShakeOffset(p, false);
    if (this.mag) this.mag.position.y += this.magShift - .16 * mag;
    if (this.bolt) this.bolt.position.x += this.boltShift - .04 * rack;
    this.magShift = .16 * mag;
    this.boltShift = .04 * rack;
  }
  private mag: THREE.Object3D | null;
  private body: THREE.Object3D | null;
  private palm = new THREE.Vector3();
  private magRest = new THREE.Vector3();
  private bodyRest = new THREE.Matrix4();
  private boltPoint = new THREE.Vector3();
  private boltRestPos = new THREE.Vector3();
  private boltRestQuat = new THREE.Quaternion();
  private boltSide: "right" | "left" = "left";
  /** `root` at rest; `clip` says what plays now. */
  constructor(private root: THREE.Object3D, private clip: () => string) {
    const part = (n: string) => { let out: THREE.Object3D | null = null; root.traverse((o) => { if (!out && /^[gh]_/i.test(o.name) && partName(o.name) === n) out = o; }); return out as THREE.Object3D | null; };
    this.bolt = part("bolt") ?? part("charging") ?? part("lever") ?? part("slide");
    this.mag = part("mag") ?? part("magazine") ?? root.getObjectByName("magazine") ?? root.getObjectByName("mag") ?? null; this.body = part("root");
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    if (this.mag) {
      // Some rigs put the pivot at the receiver. Follow the lower third of the mesh instead.
      const box = new THREE.Box3().setFromObject(this.mag);
      if (!box.isEmpty()) {
        box.getCenter(this.palm);
        this.palm.y = THREE.MathUtils.lerp(box.min.y, box.max.y, 0.3);
        this.mag.worldToLocal(this.palm);
      }
      this.magRest.copy(this.mag.getWorldPosition(V)).applyMatrix4(inv);
    }
    if (this.body) this.bodyRest.multiplyMatrices(inv, this.body.matrixWorld).invert();
    if (this.bolt) {
      const box = new THREE.Box3().setFromObject(this.bolt);
      if (!box.isEmpty()) {
        const rootBox = box.clone().applyMatrix4(inv);
        const rightProtruding = rootBox.max.z > 0.03 && rootBox.max.z > -rootBox.min.z + 0.012;
        const leftProtruding = rootBox.min.z < -0.03 && -rootBox.min.z > rootBox.max.z + 0.012;
        this.boltSide = rightProtruding ? "right" : "left";
        const sum = new THREE.Vector3();
        let count = 0;
        if (rightProtruding || leftProtruding) {
          const edgeZ = rightProtruding ? rootBox.max.z - 0.018 : rootBox.min.z + 0.018;
          const v = new THREE.Vector3(), toRoot = new THREE.Matrix4();
          this.bolt.traverse((o) => {
            const m = o as THREE.Mesh;
            const pos = m.isMesh ? m.geometry?.getAttribute("position") : undefined;
            if (!pos) return;
            toRoot.multiplyMatrices(inv, m.matrixWorld);
            for (let i = 0; i < pos.count; i++) {
              v.fromBufferAttribute(pos, i).applyMatrix4(toRoot);
              if (rightProtruding ? v.z >= edgeZ : v.z <= edgeZ) { sum.add(v); count++; }
            }
          });
        }
        if (count > 0) {
          sum.divideScalar(count).applyMatrix4(root.matrixWorld);
          this.bolt.worldToLocal(this.boltPoint.copy(sum));
        } else {
          const p = new THREE.Vector3(
            THREE.MathUtils.lerp(rootBox.min.x, rootBox.max.x, 0.25),
            THREE.MathUtils.lerp(rootBox.min.y, rootBox.max.y, 0.7),
            rightProtruding ? rootBox.max.z : rootBox.min.z,
          ).applyMatrix4(root.matrixWorld);
          this.bolt.worldToLocal(this.boltPoint.copy(p));
        }
      }
      const refInv = (this.body ? this.body.matrixWorld : root.matrixWorld).clone().invert();
      const rel = new THREE.Matrix4().multiplyMatrices(refInv, this.bolt.matrixWorld);
      this.boltRestPos.copy(this.boltPoint).applyMatrix4(rel);
      this.boltRestQuat.setFromRotationMatrix(rel);
    }
  }
  /** Moves `v` from where it rests to where the gun's own clip has carried it. The world matrices are up to date. */
  private carry(v: THREE.Vector3): THREE.Vector3 {
    return this.body ? v.applyMatrix4(this.bodyRest).applyMatrix4(REF.copy(this.root.matrixWorld).invert().multiply(this.body.matrixWorld)) : v;
  }
  /** `p` of `part`, in the model's space. The world matrices are up to date. */
  private inRoot(part: THREE.Object3D, p: THREE.Vector3): THREE.Vector3 {
    return p.applyMatrix4(part.matrixWorld).applyMatrix4(REF.copy(this.root.matrixWorld).invert());
  }
  /** Brings the world matrices up to date once, before several questions asked with `dirty` false. */
  refresh() { if (this.body || this.mag || this.bolt) this.root.updateWorldMatrix(true, true); }
  /** A point of the resting model, where the gun's own clip has carried it (a kick, a look over). In the model's space. */
  now(p: V3, dirty = true): THREE.Vector3 {
    const v = new THREE.Vector3(...p);
    if (!this.body) return v;
    if (dirty) this.root.updateWorldMatrix(true, true);
    return this.carry(v);
  }
  magazinePalm(dirty = true) {
    if (!this.mag) return null;
    const s = Math.max(Math.abs(this.mag.scale.x), Math.abs(this.mag.scale.y), Math.abs(this.mag.scale.z));
    if (s < 0.15) {
      // Hidden mag mid-swap: reach down smoothly toward the belt/pouch to fetch a fresh magazine.
      if (dirty && this.body) this.root.updateWorldMatrix(true, true);
      const v = this.carry(this.magRest.clone());
      v.x -= 0.02; v.y -= 0.26; v.z -= 0.04;
      return v;
    }
    if (dirty) this.mag.updateWorldMatrix(true, false);
    return this.inRoot(this.mag, this.palm.clone());
  }
  /** Current position of the bolt knob / charging handle in model space. */
  boltHandle(dirty = true): THREE.Vector3 | null {
    if (!this.bolt) return null;
    if (dirty) this.root.updateWorldMatrix(true, true);
    return this.inRoot(this.bolt, this.boltPoint.clone());
  }
  /** Whether a hand should actively work the bolt lever / slide / charging handle right now, and where it is in model space. */
  boltWork(clipTime?: number, dirty = true): BoltWork | null {
    if (!this.bolt) return null;
    if (dirty) this.root.updateWorldMatrix(true, true);
    REL.multiplyMatrices(REF.copy((this.body ?? this.root).matrixWorld).invert(), this.bolt.matrixWorld);
    const curPos = AT.copy(this.boltPoint).applyMatrix4(REL);
    const curQuat = TURN.setFromRotationMatrix(REL);
    const dist = curPos.distanceTo(this.boltRestPos);
    const angle = curQuat.angleTo(this.boltRestQuat);
    const clip = this.clip();
    const reloading = /reload|bolt|rack|chamber|pump/i.test(clip);
    const firing = /fire/i.test(clip);
    // Bolt-action lever rotation (e.g. sniper bolt lift/lock) engages the hand in both fire and reload.
    const rotAmt = THREE.MathUtils.smoothstep(angle, 0.04, 0.22);
    let slideAmt = 0;
    if (reloading) {
      slideAmt = THREE.MathUtils.smoothstep(dist, 0.004, 0.022);
    } else if (this.boltSide === "right" && (!firing || (clipTime ?? 1) > 0.16)) {
      slideAmt = THREE.MathUtils.smoothstep(dist, 0.004, 0.022);
    } else if (firing && (clipTime ?? 0) > 0.22) {
      slideAmt = THREE.MathUtils.smoothstep(dist, 0.012, 0.035);
    }
    const amount = Math.max(rotAmt, slideAmt);
    if (amount <= 1e-4) return null;
    return {
      side: this.boltSide,
      amount,
      point: this.inRoot(this.bolt, this.boltPoint.clone()),
    };
  }
  /** The magazine while it is out of the gun (the left hand goes with it), in the model's space; null while it is home. */
  magOut(dirty = true): THREE.Vector3 | null {
    if (!this.mag || !/reload/i.test(this.clip())) return null;
    if (dirty) this.root.updateWorldMatrix(true, true);
    const at = this.inRoot(this.mag, AT.set(0, 0, 0));
    return at.distanceTo(this.carry(HOME.copy(this.magRest))) > 0.006 ? at.clone() : null;
  }
}

/** One copy of a held model, its clips its own. */
export class HeldCopy {
  readonly root: THREE.Object3D;
  readonly castAxis: THREE.Object3D | undefined;
  readonly shot: Shot;
  readonly kind: HeldKind;
  readonly follow: Follow;
  private gone = false;
  constructor(readonly m: HeldModel) {
    this.root = m.scene.clone(true); this.kind = m.kind;
    this.castAxis = this.kind === "ring" ? this.root.getObjectByName("cast_axis") : undefined;
    this.root.position.set(0, 0, 0); this.root.quaternion.identity(); this.root.scale.setScalar(1);
    this.root.traverse((o) => { o.frustumCulled = false; if ((o as THREE.Mesh).isMesh) o.castShadow = !(this.kind === "ring" && isGlowPart(o.name)); });
    this.shot = new Shot(this.root, m.clips);
    /* 🎬 C131MOVES: a gun's hands find its magazine and bolt whatever it calls them, know when the bolt is worked, and its clips run into each other */
    const gun = this.kind === "gun", follow = () => new Follow(this.root, () => this.shot.now);
    this.follow = gun ? withHandNames(this.root, m.clips, follow) : follow();
    const bolt = this.follow["bolt"], mag = this.follow["mag"];
    if (gun && bolt) this.works = boltSpans(m.clips, bolt.name, this.follow["boltSide"] === "right", (k) => {
      const c = m.clips.find((x) => x.name.toLowerCase().replace(/^g_/, "") === k), t = mag && c?.tracks.filter((x) => x.name === mag.name + ".position");
      return t?.length ? workSpan(t, 0)?.to : undefined;
    });
    if (gun) { const moved = new Set(m.clips.flatMap((c) => c.tracks.filter((t) => /\.(position|quaternion)$/.test(t.name)).map((t) => t.name.replace(/\.\w+$/, "")))), objects: THREE.Object3D[] = []; this.root.traverse((o) => { if (moved.has(o.name)) objects.push(o); }); this.carry = new PoseCarry(objects); }
    if (gun) this.pumped(); // home is where it rests
    this.glow(false);
    m.refs = (m.refs ?? 0) + 1;
  }
  private works = new Map<string, Span>();
  private carry: PoseCarry | null = null;
  /** Another clip, from the pose it is in now. */
  change(name: string, loop: boolean) {
    const was = this.shot.now, clock = this.shot.clock();
    this.carry?.undo(); this.carry?.from(moveBlend("g_" + was.replace(/^g_/, ""), "g_" + name.replace(/^g_/, ""), !!clock && clock.at < clock.long - 0.05));
    if (name) this.shot.play(name, loop); else this.shot.rest();
    if (this.carry) { this.shot.mixer.update(0); this.carry.ease(0); }
  }
  step(dt: number) { this.carry?.undo(); this.shot.step(dt); this.carry?.ease(dt); }
  /** How far a pump has slid from home: the hand round it slides along. */
  pumped(dirty = true): THREE.Vector3 | null {
    const b = this.follow["bolt"]; if (!b || !/pump/i.test(b.name)) return null;
    const at = this.follow.boltHandle(dirty)!, home = this.follow.now((this.pumpHome ??= at.clone()).toArray() as V3, false); return at.sub(home);
  }
  private pumpHome: THREE.Vector3 | null = null;
  /** The hand on its bolt now, by the clip's own time: null while no hand works it. */
  boltHand(dirty = true): BoltWork | null {
    const span = this.works.get(this.shot.now.toLowerCase().replace(/^g_/, "")), at = span && this.shot.clock()?.at, amount = span && at !== undefined ? boltReach(at, span) : 0;
    const point = amount > 1e-3 ? this.follow.boltHandle(dirty) : null;
    return point && { side: this.follow["boltSide"], amount, point };
  }
  /** A lantern's light shell is a solid skin over its body: it shows only while the lantern gives light. */
  glow(on: boolean) { if (this.kind !== "lantern") return; let body = false; const shells: THREE.Object3D[] = []; this.root.traverse((o) => { if (!(o as THREE.Mesh).isMesh) return; if (/^(glow|swirl)/i.test(o.name)) shells.push(o); else body = true; }); if (body) for (const o of shells) o.visible = on; }
  dispose() {
    if (this.gone) return;
    this.gone = true; this.shot.dispose(); this.root.removeFromParent();
    this.m.refs = Math.max(0, (this.m.refs ?? 0) - 1); freeUnused(this.m);
  }
}

/** A glove's middle fits a 4 px arm with its sleeve on (the cards: made for 0.225 of a block). */
const GLOVE = 1.16;
/** Puts a glove over the end of an arm (`hand`: at the arm's end, the arm down -y, its front +z), or a ring on its fist. */
export function wearOn(hand: THREE.Object3D, c: HeldCopy) {
  const g = new THREE.Group(); g.name = "worn"; g.add(c.root);
  if (c.kind === "glove") {
    /* a left gauntlet: its fingers go on past the arm, its thumb to the front, its palm to the leg */
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(-1, 0, 0)));
    g.scale.setScalar(GLOVE); g.position.y = c.m.wrist * GLOVE;
  } else {
    /* a ring: one unit is one skin pixel; its stone stands off the front of the fist, its band half in the finger */
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)));
    g.scale.setScalar(1 / 16); g.position.set(-0.5 / 16, 1.1 / 16, (2.28 - 0.5) / 16);
  }
  hand.add(g);
  return g;
}
export const wornArm = (k: HeldKind): "left" | "right" | null => (k === "glove" ? "left" : k === "ring" ? "right" : null);
/** A lantern's size and turn: its handle at 0, its port to you (+z). */
export function hang(c: HeldCopy, tall: number): THREE.Group {
  const b = c.m.all, s = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3()), k = tall / Math.max(1e-6, s.y), g = new THREE.Group(), port = c.root.getObjectByName("port");
  c.root.scale.setScalar(k); c.root.position.set(-mid.x * k, -b.max.y * k + 0.012, -mid.z * k);
  g.rotation.y = faceTurn(c.m.url, port ? port.getWorldPosition(V).z : null); g.add(c.root);
  const out = new THREE.Group(); out.add(g); return out;
}
