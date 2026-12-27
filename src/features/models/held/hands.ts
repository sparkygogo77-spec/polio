/**
 * 🎭 SKINFIT: any held thing in first person, in your own hands. One set of sums for the rounds' view and for Play
 * (`play/gun.ts`, `play/held.ts`), so what you judge in a round is what you then hold.
 *
 * The view's own space: x right, y up, -z ahead, at the game's 70° hand view.
 */
import * as THREE from "three";
import { lightHand } from "../light/hand";
import { project } from "./cast";
import { faceRingOutward } from "./ringOrientation";
import { SkinArm } from "@/features/skins/body";
import type { GunFit, V3 } from "./fit";
import { hang, wearOn, type BoltWork, type Follow, type HeldCopy } from "./item";

const D = THREE.MathUtils.degToRad, v3 = (a: V3) => new THREE.Vector3(...a);
export { FP_ARM, HAND_FOV, NO_TURN, inspectTurn, placeGun, type Kick, type Turn } from "./place";
import { GUN_CUES, thingOf } from "@/features/soundear/earRules";
import { oneHanded, reloadShakeOffset } from "./handling";
import { AHEAD, reloadReach, FP_ARM, HAND_FOV, NO_TURN, inspectTurn, placeGun, type Kick, type Turn } from "./place";
/** In a reload the right arm comes in from the side, so it never covers the magazine. */
const ASIDE = v3([1.35, -0.78, -1.0]);
const FROM = { right: v3([0.56, -0.86, -0.02]), left: v3([-0.68, -0.94, -0.10]) }, UP = new THREE.Vector3(0, 1, 0), AWAY = v3([-0.62, -1.05, -0.5]);

/** The hand's inspect on one gun: the clip's own turning of the body is taken out (the hand turns the whole gun instead). */
export class InspectHold {
  private t = -1;
  private body: { o: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion } | null = null;
  /** Where the hand has the gun now. */
  turn: Turn = NO_TURN;
  /** A fresh gun, at rest (before any clip has moved it). */
  hold(root: THREE.Object3D | null) {
    this.t = -1; this.turn = NO_TURN; this.body = null;
    let b: THREE.Object3D | null = null; root?.traverse((o) => { if (!b && /^g_root$/i.test(o.name)) b = o; });
    const o = b as THREE.Object3D | null; if (o) this.body = { o, p: o.position.clone(), q: o.quaternion.clone() };
  }
  /** After the clip's frame: `clip` plays now, `long` seconds. */
  step(dt: number, clip: string, long: number): Turn {
    const looking = /inspect/i.test(clip);
    this.t = looking ? (this.t < 0 ? 0 : this.t + dt) : -1;
    if (looking && this.body) { this.body.o.position.copy(this.body.p); this.body.o.quaternion.copy(this.body.q); }
    this.turn = looking ? inspectTurn(this.t / Math.max(0.5, long)) : NO_TURN;
    return this.turn;
  }
}
/** 🔫 BRW-02: the support fist of a two-handed pistol, from the grip, in view metres: against the firing fist's left side and a
 *  little under it. Arms keep one size whatever the gun's, so this does not grow with the gun. */
const CUP = v3([-0.105, -0.06, 0.03]);
/** Play then moves the support hand off the gun (`supportHandPush` in `play/gun.ts`: 3 to 3.6 cm for every pistol, times its 0.6
 *  gain), in gun metres, so it grows with the gun: the hand hung loose under a 1911 and left the view on a B23R. */
const PISTOL_PUSH = v3([0, -0.0195, -0.0156]);
/**
 * Both hands on it: the right on the grip wherever the gun's own clip carries it (reaching up to work a right-side bolt lever
 * during bolt cycling & reload racking), the left under a rifle's barrel, round a pistol's grip from the hip and aimed, on the magazine
 * during drop/fetch/insert, and racking left-side charging handles or slides.
 */
export function gunArms(
  right: SkinArm,
  left: SkinArm,
  holder: THREE.Object3D,
  f: GunFit,
  on: Pick<Follow, "now"> & Partial<Pick<Follow, "magazinePalm" | "boltHandle" | "refresh">>,
  e: number,
  contact: number,
  load = 0,
  turn: Turn = NO_TURN,
  bolt: BoltWork | null = null,
  reloadProgress = 0,
  /** The caller moves the support hand off the gun afterwards (Play does; the rounds' view does not). */
  pushed = true,
  /** The gun's world matrices are up to date already. */
  fresh = false,
) {
  /* one update for all that is asked of the gun below; one that cannot do that brings itself up to date each time */
  if (!fresh) on.refresh?.();
  const dirty = !fresh && !on.refresh;
  const armScale = FP_ARM * (f.long ? 0.84 : 0.92);
  right.group.scale.setScalar(armScale); left.group.scale.setScalar(armScale);
  const grip = on.now(f.grip, dirty).applyMatrix4(holder.matrix), lift = turn.lift * (1 - e);
  const rightFrom = FROM.right.clone().lerp(ASIDE, load);
  /* and the fist sits to the gun's right, behind the grip as you see it; in an inspect the wrist rolls with the gun */
  const up = lift > 1e-4 ? UP.clone().applyAxisAngle(AHEAD, D(-turn.roll * (1 - e) * 0.85)) : UP.clone();
  if (bolt && bolt.side === "right" && bolt.amount > 1e-4) {
    const k = THREE.MathUtils.clamp(bolt.amount, 0, 1);
    const knob = bolt.point.clone().applyMatrix4(holder.matrix).add(v3([0.024, -0.018, 0.014]));
    grip.lerp(knob, k);
    grip.y += 0.022 * Math.sin(Math.PI * k);
    rightFrom.lerp(v3([0.86, -0.58, -0.06]), k);
    up.applyAxisAngle(AHEAD, D(-24 * k));
  }
  right.reach(grip, rightFrom, up);
  /* the other hand: down out of the way while a pistol is up to be looked at */
  if (oneHanded()) { left.group.visible = false; return; }
  const support = on.now(f.off, dirty).applyMatrix4(holder.matrix);
  const palm = f.long ? support.add(v3([0, -0.05, 0]))
    : support.add(CUP);
  if (!f.long) {
    if (pushed) palm.addScaledVector(PISTOL_PUSH.clone().multiply(holder.scale).applyQuaternion(holder.quaternion), turn.lift - 1);
    palm.lerp(AWAY, THREE.MathUtils.smoothstep(lift, 0, 0.6));
  }
  const leftFrom = FROM.left.clone();
  const leftUp = v3([0.5, 1, 0]);
  if (contact > 0) {
    const mag = on.magazinePalm?.(dirty) ?? on.now(f.grip, dirty);
    palm.lerp(mag.applyMatrix4(holder.matrix).add(v3([-0.035, -0.05, 0.02])), contact);
    palm.y -= 0.09 * Math.sin(Math.PI * contact);
    if (reloadProgress > 0.64 && reloadProgress < 0.78) {
      // Crisp palm-seat tap as the fresh magazine locks into the magwell.
      const slap = Math.sin(((reloadProgress - 0.64) / 0.14) * Math.PI);
      palm.y += 0.018 * slap * contact;
    }
  }
  let leftRack = 0;
  if (bolt && bolt.side === "left" && bolt.amount > 1e-4) {
    leftRack = THREE.MathUtils.clamp(bolt.amount, 0, 1) * (1 - contact * 0.65);
    const rackAt = bolt.point.clone().applyMatrix4(holder.matrix).add(v3([-0.028, 0.008, 0.022]));
    palm.lerp(rackAt, leftRack);
    leftFrom.lerp(v3([-0.82, -0.66, -0.14]), leftRack);
    leftUp.lerp(v3([0.2, 1, 0.2]), leftRack);
  } else if (!bolt && reloadProgress > 0.74 && reloadProgress < 0.96) {
    const rack = reloadShakeOffset(reloadProgress, e).rack;
    const handle = rack > 0.02 ? on.boltHandle?.(dirty) : null;
    if (handle) {
      leftRack = THREE.MathUtils.clamp(rack * 1.15, 0, 1) * (1 - contact * 0.5);
      palm.lerp(handle.applyMatrix4(holder.matrix).add(v3([-0.028, 0.008, 0.022])), leftRack);
      leftFrom.lerp(v3([-0.82, -0.66, -0.14]), leftRack);
    }
  }
  left.reach(palm, leftFrom, leftUp);
  left.group.visible = palm.y > -0.95 || leftRack > 0.05;
}

const cleanScale = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 1);

/** +X runs down the barrel. Keep placeGun's blended grip/eye anchor fixed, even during recoil. */
export function scaleFirstPersonGun(holder: THREE.Object3D, fit: GunFit, aim: number, eye: THREE.Vector3, fpScale = 1, fpWidth = 1) {
  const s = cleanScale(fpScale, 0.4, 2), w = cleanScale(fpWidth, 0.6, 1.6);
  if (s === 1 && w === 1) return;
  const pivot = v3(fit.grip).lerp(eye, Number.isFinite(aim) ? Math.max(0, Math.min(1, aim)) : 0);
  const before = pivot.clone().applyMatrix4(holder.matrix);
  holder.scale.multiply(new THREE.Vector3(s, s * w, s * w));
  holder.position.copy(before.sub(pivot.multiply(holder.scale).applyQuaternion(holder.quaternion)));
  holder.updateMatrix();
}

/** HeldMan smooths its pivot across frames. Resize only its copy, around the animated fist. */
export function scaleWorldGun(man: import("./man").HeldMan, aim: number, tpScale = 1, tpWidth = 1) {
  const c = man.item;
  if (c?.kind !== "gun" || !c.m.gun) return;
  const { root, follow, m: { gun: fit } } = c;
  const s = cleanScale(tpScale, 0.4, 2), w = cleanScale(tpWidth, 0.6, 1.6);
  if (s === 1 && w === 1) {
    root.scale.setScalar(1);
    root.position.set(0, 0, 0);
    root.updateMatrix();
    return;
  }
  /* Follow answers in the gun's own space, so this one update still holds after the gun is resized below. */
  root.updateWorldMatrix(true, true);
  const grip = follow.now(fit.grip, false);
  root.scale.set(s, s * w, s * w);
  root.position.copy(grip).multiply(root.scale).negate().add(grip);
  root.updateMatrix();

  // Follow returns gun-local points. Move the support hand with the foregrip or magazine.
  const mag = follow.magOut(false);
  if (!fit.long && aim <= 0.3 && !mag) return;
  const pivot = root.parent!;
  const target = (mag ?? follow.now(fit.off, false)).applyMatrix4(root.matrix).applyMatrix4(pivot.matrix);
  if (!fit.long && !mag) target.x += 0.07;
  const right = grip.applyMatrix4(pivot.matrix), left = man.body.left;
  for (let n = 0; n < 12 && target.distanceTo(left.root.position) > 0.555; n++) target.lerp(right, 0.1);
  left.reach(target);
  man.miss.left = left.miss(man.body.upper.localToWorld(target));
}

export type HandsIn = { /** where he set the gun in his hands: right, up and nearer (metres), gone down the sights */ place?: { x: number; y: number; z: number }; fpScale?: number; fpWidth?: number; reloadProgress?: number; mode?: import("./place").PoseMode; dt: number; /** 0 at rest, 1 aimed or raised */ aim: number; /** a swing, 0 to 1 */ swing?: number; sway?: readonly [number, number]; bob?: { x: number; y: number; rz?: number }; /** a lantern's hang, its tilt */ hang?: readonly [number, number]; kick?: Kick; /** it gives light now */ lit?: boolean };
const mix = (a: V3, b: V3, k: number) => v3(a).lerp(v3(b), k);

/** Your two hands and what is in them. */
export class FpHands {
  readonly group = new THREE.Group();
  readonly right = new SkinArm(-1);
  readonly left = new SkinArm(1);
  readonly holder = new THREE.Group();
  item: HeldCopy | null = null;
  private on: THREE.Object3D | null = null;
  private cues: Record<string, [string, number][]> | undefined;
  load = 0;
  /** What `pose` last gave `gunArms`, so `syncArms` can ask again. */
  private reach: { e: number; contact: number; turn: Turn; bolt: BoltWork | null; progress: number } | null = null;
  /** 🎛 SANDGUN2: the hand's inspect (tests read `look.turn`). */
  readonly look = new InspectHold();
  constructor() { this.group.name = "first person hands"; this.group.add(this.right.group, this.left.group, this.holder); }
  /** Takes a copy in hand (its own: it is let go of with the next one). */
  hold(c: HeldCopy | null) {
    this.item?.dispose(); this.on?.removeFromParent(); this.holder.clear(); this.item = c; this.on = null; this.load = 0; this.reach = null;
    this.cues = c?.kind === "gun" ? GUN_CUES[thingOf(c.m.url)?.id ?? (c.m.gun?.long ? "gun_rifle" : "gun_pistol")] : undefined;
    this.look.hold(c?.kind === "gun" ? c.root : null);
    if (!c) return;
    if (c.kind === "glove") this.on = wearOn(this.left.hand, c);
    else if (c.kind === "ring") this.on = wearOn(this.right.hand, c);
    else if (c.kind === "lantern") this.holder.add(hang(c, 0.42));
    else if (c.kind === "gun") this.holder.add(c.root);
    else this.holder.add(upright(c, 0.5));
  }
  pose(i: HandsIn) {
    const c = this.item, e = i.aim * i.aim * (3 - 2 * i.aim), calm = 1 - 0.95 * (c?.kind === "gun" ? e : 0) /* 🎛 SANDGUN: aimed, the sights all but sit still */, s = Math.sin((i.swing ?? 0) * Math.PI);
    this.group.position.set((i.bob?.x ?? 0) * calm, (i.bob?.y ?? 0) * calm, 0);
    this.group.rotation.set(-(i.sway?.[0] ?? 0) * calm, -(i.sway?.[1] ?? 0) * calm, (i.bob?.rz ?? 0) * calm, "ZXY");
    this.left.group.visible = true;
    if (c?.kind !== "gun") { this.right.group.scale.setScalar(1); this.left.group.scale.setScalar(1); }
    const idle = () => this.right.reach(v3([0.5, -0.5 + 0.1 * s, -0.82 - 0.2 * s]), FROM.right, UP);
    if (!c) { idle(); this.left.group.visible = false; return; }
    if (c.kind === "gun" && c.m.gun) {
      const activeClock = c.shot.clock();
      const clock = /reload/i.test(c.shot.now) ? activeClock : null;
      const progress = i.reloadProgress ?? (clock ? clock.at / clock.long : 0);
      c.follow.proceduralReload(clock ? 0 : progress);
      const contact = clock ? reloadReach(clock.at, clock.long, Object.fromEntries(this.cues?.[clock.name] ?? [])) : reloadReach(progress, 1);
      this.load += (reloadShakeOffset(progress, e).hold - this.load) * (1 - Math.exp(-i.dt * 8));
      const turn = this.look.step(i.dt, c.shot.now, c.m.clips.find((x) => x.name === c.shot.now)?.duration ?? 2.4);
      placeGun(this.holder, c.m.gun, e, i.kick, c.m.gun.sight, this.load, turn, i.mode, i.dt, progress);
      const { x = 0, y = 0, z = 0 } = i.place ?? {};
      if (x || y || z) { this.holder.position.add(v3([x * (1 - e), y * (1 - e), z * (1 - e)])); this.holder.updateMatrix(); }
      scaleFirstPersonGun(this.holder, c.m.gun, e, v3(c.m.gun.sight), i.fpScale, i.fpWidth);
      /* once, after the clip, the reload and the inspect have all moved the gun's parts */
      c.follow.refresh();
      const bolt = c.follow.boltWork(activeClock?.at, false);
      this.reach = { e, contact, turn, bolt, progress };
      this.syncArms(); return;
    }
    this.holder.quaternion.identity(); this.holder.scale.setScalar(1);
    if (c.kind === "glove") {
      /* his own left hand: down beside him, then held up before his eyes with its back to him */
      this.left.reach(mix([-0.4, -0.5, -0.86], [-0.2, -0.36, -0.86], e).add(v3([0, 0.06 * s, 0])), mix([-0.62, -1.15, -0.2], [-0.34, -1.2, -0.66], e), mix([0.72, 0.55, 0.4], [1, 0.1, 0.12], e));
      idle();
    } else if (c.kind === "ring") {
      const back = (i.kick?.back ?? 0) * 0.06;
      this.right.reach(mix([0.36, -0.32, -0.7], [0.13, -0.17, -0.74], e).add(v3([0, 0, back])), mix([0.66, -0.9, -0.16], [0.4, -0.72, -0.02], e), mix([-0.5, 1, 0.5], [-0.16, 1, 0.7], e));
      if (this.on) faceRingOutward(this.on.quaternion, this.right.group.quaternion);
      project(c, this.group, 0, true);
      this.left.group.visible = false;
    } else if (c.kind === "lantern") {
      const at = mix([-0.44, -0.04, -0.95], [-0.2, 0.12, -0.82], e).add(v3([0, 0.07 * s, 0]));
      /* the arm comes in from the side, so it is over the lantern and never before it */
      this.left.reach(at, mix([-1.35, -0.16, -0.62], [-1.2, -0.02, -0.5], e), v3([0.2, 0.9, 0.4]));
      this.holder.position.copy(at); this.holder.rotation.set(i.hang?.[0] ?? 0, 0, i.hang?.[1] ?? 0); c.glow(!!i.lit); idle();
    } else {
      const at = mix([0.34, -0.36, -0.78], [0.08, -0.3, -0.7], e).add(v3([-0.2 * s, 0.12 * s, -0.16 * s]));
      this.right.reach(at, FROM.right, UP); this.holder.position.copy(at); this.holder.rotation.set(-0.95 * s - 0.2, -0.35, 0.12); this.left.group.visible = false;
    }
  }
  /** Both fists back on the gun after `holder` moved or changed size (the aimed preview does that once `pose` is done). */
  syncArms() {
    const c = this.item, r = this.reach;
    if (c?.kind !== "gun" || !c.m.gun || !r) return;
    gunArms(this.right, this.left, this.holder, c.m.gun, c.follow, r.e, r.contact, this.load, r.turn, r.bolt, r.progress, false, true);
  }
  dispose() { this.hold(null); this.right.dispose(); this.left.dispose(); this.group.removeFromParent(); }
}
/** Anything else stands up out of the fist, its longest side up. */
export function upright(c: HeldCopy, tall: number): THREE.Group {
  const b = c.m.all, s = b.getSize(new THREE.Vector3()), m = b.getCenter(new THREE.Vector3()), k = Math.min(1.6, tall / Math.max(s.x, s.y, s.z, 1e-3)), g = new THREE.Group(), turn = new THREE.Group();
  c.root.position.set(-m.x, -m.y, -m.z); turn.add(c.root); turn.scale.setScalar(k);
  if (s.x > s.y * 1.15 && s.x >= s.z) turn.rotation.z = Math.PI / 2; else if (s.z > s.y * 1.15) turn.rotation.x = -Math.PI / 2;
  turn.position.y = Math.max(s.x, s.y, s.z) * k * 0.38; g.add(turn); return g;
}

/** The hand's own pass after the world: its own light and reflections (so silver reads as silver), depth cleared. */
const rooms = new WeakMap<THREE.WebGLRenderer, Promise<THREE.Texture>>();
/** A room's reflections for metal, made once for each renderer. */
export function room(r: THREE.WebGLRenderer): Promise<THREE.Texture> {
  let p = rooms.get(r);
  if (!p) { p = import("three/examples/jsm/environments/RoomEnvironment.js").then(({ RoomEnvironment }) => { const pm = new THREE.PMREMGenerator(r), box = new RoomEnvironment(); try { return pm.fromScene(box, 0.04).texture; } finally { box.dispose(); pm.dispose(); } }); rooms.set(r, p); }
  return p;
}
/** The graphics card dropped this renderer's picture and gave it back: its reflections are made again and the old ones
 *  let go of. Null when it never had any. */
export function rebakeRoom(r: THREE.WebGLRenderer): Promise<THREE.Texture> | null {
  const old = rooms.get(r);
  if (!old) return null;
  rooms.delete(r);
  const next = room(r);
  void next.then(() => old).then((t) => t.dispose()).catch(() => {});
  return next;
}
export class HandPass {
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(HAND_FOV, 1, 0.01, 20);
  /** The reflections worn (or on their way): another promise when they were made again. */
  private env: Promise<THREE.Texture> | null = null;
  constructor() {
    this.scene.name = "hand_pass";
    const key = new THREE.DirectionalLight(0xffffff, 1.6), rim = new THREE.DirectionalLight(0xbfd4ff, 0.7);
    key.position.set(-0.6, 1, 0.4); rim.position.set(1, 0.3, -1);
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x403a34, 1.1), key, rim, this.cam);
  }
  render(r: THREE.WebGLRenderer, aspect: number, fov = HAND_FOV, ready?: () => void) {
    const env = room(r);
    if (this.env !== env) { this.env = env; void env.then((t) => { if (this.env !== env) return; this.scene.environment = t; ready?.(); }).catch(() => {}); }
    this.cam.aspect = aspect; this.cam.fov = fov; this.cam.updateProjectionMatrix();
    const auto = r.autoClear; r.autoClear = false; r.clearDepth(); lightHand(r, this.scene, () => r.render(this.scene, this.cam)); r.autoClear = auto;
  }
}
