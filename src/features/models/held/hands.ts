/**
 * 🎭 SKINFIT: any held thing in first person, in your own hands. One set of sums for the rounds' view and for Play
 * (`play/gun.ts`, `play/held.ts`), so what you judge in a round is what you then hold.
 *
 * The view's own space: x right, y up, -z ahead, at the game's 70° hand view.
 */
import * as THREE from "three";
import { lightHand } from "../light/hand";
import { SkinArm } from "@/features/skins/body";
import type { GunFit, V3 } from "./fit";
import { hang, wearOn, type Follow, type HeldCopy } from "./item";

const D = THREE.MathUtils.degToRad, v3 = (a: V3) => new THREE.Vector3(...a);
export const HAND_FOV = 70;
/** A gun's kick (`play/gunRules.ts` Recoil). */
export type Kick = { pitch: number; back: number; up: number; roll: number };
const STILL: Kick = { pitch: 0, back: 0, up: 0, roll: 0 };
/** Where the grip is from the hip and where the sights are when aiming, for a short gun and a long one. */
/* 🎛 SANDGUN (J, 15 Dec: "the hand is covering too much and the gun looks small"): the hip grip nearer the eye and further right,
   so the gun reads as big as it does by itself and in game; the arm is the same skin arm for every gun, so a swap never grows it. */
const HIP = { short: v3([0.25, -0.33, -0.66]), long: v3([0.235, -0.3, -0.5]) }, ADS = { short: v3([0, -0.0312, -0.8]), long: v3([0, -0.026, -0.4]) };
/** In a reload the right arm comes in from the side, so it never covers the magazine. */
const ASIDE = v3([1.35, -0.78, -1.0]);
const FROM = { right: v3([0.56, -0.86, -0.02]), left: v3([-0.5, -0.86, -0.06]) }, UP = new THREE.Vector3(0, 1, 0), AWAY = v3([-0.62, -1.05, -0.5]);

/** In a reload it comes up before you, nearer the middle, tipped so the magazine shows. */
const LOAD = { short: v3([0.13, -0.17, -0.78]), long: v3([0.16, -0.2, -0.62]) };
/**
 * 🎛 SANDGUN2 (J, 15 Dec: "the inspect also moves weird in the hand create animations for the hand movements"): the gun's own
 * inspect clip turned the gun about inside a still fist, so the arm chased the grip. Now the hand does it: the gun comes up
 * before you, the wrist swings the muzzle across so its whole left side faces you (the slide stop, the grip panel), then
 * tips the muzzle up and rolls it toward you (the top, the sights), and puts it back. The grip stays in the fist all the way; the other hand
 * stays down out of the way (a rifle keeps it under the barrel). Keys in degrees, at shares of the move.
 */
export type Turn = { lift: number; roll: number; yaw: number; tip: number };
export const NO_TURN: Turn = { lift: 0, roll: 0, yaw: 0, tip: 0 };
const TURN_KEYS: { at: number; t: Turn }[] = [
  { at: 0, t: NO_TURN },
  { at: 0.14, t: { lift: 1, roll: 0, yaw: 22, tip: 8 } },
  { at: 0.4, t: { lift: 1, roll: 14, yaw: 64, tip: 6 } },
  { at: 0.52, t: { lift: 1, roll: 12, yaw: 58, tip: 8 } },
  { at: 0.78, t: { lift: 1, roll: -34, yaw: 24, tip: 32 } },
  { at: 0.92, t: { lift: 0.3, roll: -8, yaw: 6, tip: 6 } },
  { at: 1, t: NO_TURN },
];
/** Where the hand has the gun `p` (0 to 1) of the way through an inspect. */
export function inspectTurn(p: number): Turn {
  if (!(p > 0 && p < 1)) return NO_TURN;
  const i = Math.max(0, TURN_KEYS.findIndex((k) => k.at > p) - 1), a = TURN_KEYS[i]!, b = TURN_KEYS[i + 1] ?? a, x = (p - a.at) / Math.max(1e-6, b.at - a.at), s = x * x * (3 - 2 * x);
  const m = (k: keyof Turn) => a.t[k] + (b.t[k] - a.t[k]) * s;
  return { lift: m("lift"), roll: m("roll"), yaw: m("yaw"), tip: m("tip") };
}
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
/** Where an inspect holds the gun: before you, a little right of the middle, near enough to see. */
const LOOK = { short: v3([0.17, -0.22, -0.56]), long: v3([0.18, -0.24, -0.5]) };
/** The forward axis, for rolling about the barrel. */
const AHEAD = new THREE.Vector3(0, 0, -1), SIDE = new THREE.Vector3(1, 0, 0);

/** A gun in the view: at the hip, coming up to the eye as `e` goes 0 to 1. `eye`: another point to look through (a dot).
 *  `load`: how far into a reload's hold it is. `turn`: the hand turning it to look it over (an inspect). */
export function placeGun(holder: THREE.Object3D, f: GunFit, e: number, kick: Kick = STILL, eye: V3 | THREE.Vector3 = f.sight, load = 0, turn: Turn = NO_TURN) {
  const lift = turn.lift * (1 - e);
  const hip = (f.long ? HIP.long : HIP.short).clone().lerp(f.long ? LOAD.long : LOAD.short, load).lerp(f.long ? LOOK.long : LOOK.short, lift), ads = f.long ? ADS.long : ADS.short, k = f.long ? 0.6 : 1;
  holder.scale.setScalar(f.scale);
  holder.rotation.set(0, Math.PI / 2 + D(5.5 * (1 - e) + 9 * load), 0, "YXZ");
  /* the wrist's turn, in the view's own axes, so it is the same for every gun's own way round */
  if (lift > 1e-4 || Math.abs(turn.roll) > 1e-3) {
    const w = 1 - e;
    holder.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(SIDE, D(turn.tip * w)));
    holder.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, D(turn.yaw * w)));
    holder.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(AHEAD, D(-turn.roll * w)));
  }
  /* 🔫 GUNHAND (J, 13 Dec 2026: "the reload is orientated the wrong way"): the muzzle stays ahead of you and goes up; the gun rolls
     so the foot of its grip swings out to your left hand. It turned its side across the view, the magazine hidden behind the arm. */
  holder.rotateZ(D((f.long ? 14 : 24) * load)); holder.rotateX(D((f.long ? 26 : 38) * load));
  holder.rotateZ(D((kick.pitch * 0.25 + kick.up * 4) * k)); holder.rotateX(D(kick.roll * 0.05));
  const at = (p: V3 | THREE.Vector3) => (Array.isArray(p) ? v3(p) : p.clone()).multiplyScalar(f.scale).applyQuaternion(holder.quaternion);
  const a = hip.clone().sub(at(f.grip)), b = ads.clone().sub(at(eye));
  holder.position.lerpVectors(a, b, e).add(new THREE.Vector3(0, kick.up * 0.03, kick.back * 0.05));
  holder.updateMatrix();
}
/**
 * Both hands on it: the right on the grip wherever the gun's own clip carries it, the left under a rifle's barrel, round a
 * pistol's grip while you aim, and on the magazine while that is out.
 */
export function gunArms(right: SkinArm, left: SkinArm, holder: THREE.Object3D, f: GunFit, on: Pick<Follow, "now" | "magOut">, e: number, held: { left: THREE.Vector3 }, k: number, load = 0, turn: Turn = NO_TURN) {
  const grip = on.now(f.grip).applyMatrix4(holder.matrix), mag = on.magOut(), lift = turn.lift * (1 - e);
  /* and the fist sits to the gun's right, behind the grip as you see it; in an inspect the wrist rolls with the gun */
  const up = lift > 1e-4 ? UP.clone().applyAxisAngle(AHEAD, D(-turn.roll * (1 - e) * 0.85)) : UP;
  right.reach(grip.add(v3([0.02, -0.03, 0.02])).addScaledVector(v3([0, 0, 1]).applyQuaternion(holder.quaternion), 0.09 * load), FROM.right.clone().lerp(ASIDE, load), up);
  /* the other hand: down out of the way while a pistol is up to be looked at */
  const want = mag ? mag.applyMatrix4(holder.matrix).add(v3([-0.03, -0.07, 0.02])) : lift > 0.02 ? (f.long ? on.now(f.off).applyMatrix4(holder.matrix).add(v3([0, -0.05, 0])) : AWAY) : f.long ? on.now(f.off).applyMatrix4(holder.matrix).add(v3([0, -0.05, 0])) : AWAY.clone().lerp(on.now(f.off).applyMatrix4(holder.matrix).add(v3([-0.12, -0.05, 0.03])), e);
  held.left.lerp(want, k);
  left.reach(held.left, FROM.left, v3([0.5, 1, 0]));
  left.group.visible = held.left.y > -0.95;
}

export type HandsIn = { dt: number; /** 0 at rest, 1 aimed or raised */ aim: number; /** a swing, 0 to 1 */ swing?: number; sway?: readonly [number, number]; bob?: { x: number; y: number; rz?: number }; /** a lantern's hang, its tilt */ hang?: readonly [number, number]; kick?: Kick; /** it gives light now */ lit?: boolean };
const mix = (a: V3, b: V3, k: number) => v3(a).lerp(v3(b), k);

/** Your two hands and what is in them. */
export class FpHands {
  readonly group = new THREE.Group();
  readonly right = new SkinArm(-1);
  readonly left = new SkinArm(1);
  readonly holder = new THREE.Group();
  item: HeldCopy | null = null;
  private on: THREE.Object3D | null = null;
  private at = { left: AWAY.clone() };
  private load = 0;
  /** 🎛 SANDGUN2: the hand's inspect (tests read `look.turn`). */
  readonly look = new InspectHold();
  constructor() { this.group.name = "first person hands"; this.group.add(this.right.group, this.left.group, this.holder); }
  /** Takes a copy in hand (its own: it is let go of with the next one). */
  hold(c: HeldCopy | null) {
    this.item?.dispose(); this.on?.removeFromParent(); this.holder.clear(); this.item = c; this.on = null; this.at.left.copy(AWAY); this.look.hold(c?.kind === "gun" ? c.root : null);
    if (!c) return;
    if (c.kind === "glove") this.on = wearOn(this.left.hand, c);
    else if (c.kind === "ring") this.on = wearOn(this.right.hand, c);
    else if (c.kind === "lantern") this.holder.add(hang(c, 0.42));
    else if (c.kind === "gun") this.holder.add(c.root);
    else this.holder.add(upright(c, 0.5));
  }
  pose(i: HandsIn) {
    const c = this.item, e = i.aim * i.aim * (3 - 2 * i.aim), calm = 1 - 0.95 * (c?.kind === "gun" ? e : 0) /* 🎛 SANDGUN: aimed, the sights all but sit still */, s = Math.sin((i.swing ?? 0) * Math.PI), k = 1 - Math.exp(-i.dt * 14);
    this.group.position.set((i.bob?.x ?? 0) * calm, (i.bob?.y ?? 0) * calm, 0);
    this.group.rotation.set(-(i.sway?.[0] ?? 0) * calm, -(i.sway?.[1] ?? 0) * calm, (i.bob?.rz ?? 0) * calm, "ZXY");
    this.left.group.visible = true;
    const idle = () => this.right.reach(v3([0.5, -0.5 + 0.1 * s, -0.82 - 0.2 * s]), FROM.right, UP);
    if (!c) { idle(); this.left.group.visible = false; return; }
    if (c.kind === "gun" && c.m.gun) {
      this.load += ((/reload/i.test(c.shot.now) ? 1 : 0) - this.load) * (1 - Math.exp(-i.dt * 8));
      const turn = this.look.step(i.dt, c.shot.now, c.m.clips.find((x) => x.name === c.shot.now)?.duration ?? 2.4);
      placeGun(this.holder, c.m.gun, e, i.kick, c.m.gun.sight, this.load, turn); gunArms(this.right, this.left, this.holder, c.m.gun, c.follow, e, this.at, i.dt > 0 ? k : 1, this.load, turn); return;
    }
    this.holder.quaternion.identity(); this.holder.scale.setScalar(1);
    if (c.kind === "glove") {
      /* his own left hand: down beside him, then held up before his eyes with its back to him */
      this.left.reach(mix([-0.4, -0.5, -0.86], [-0.2, -0.36, -0.86], e).add(v3([0, 0.06 * s, 0])), mix([-0.62, -1.15, -0.2], [-0.34, -1.2, -0.66], e), mix([0.72, 0.55, 0.4], [1, 0.1, 0.12], e));
      idle();
    } else if (c.kind === "ring") {
      const back = (i.kick?.back ?? 0) * 0.06;
      this.right.reach(mix([0.36, -0.32, -0.7], [0.13, -0.17, -0.74], e).add(v3([0, 0, back])), mix([0.66, -0.9, -0.16], [0.4, -0.72, -0.02], e), mix([-0.5, 1, 0.5], [-0.16, 1, 0.7], e));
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
  if (!p) { p = import("three/examples/jsm/environments/RoomEnvironment.js").then(({ RoomEnvironment }) => { const pm = new THREE.PMREMGenerator(r), t = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); return t; }); rooms.set(r, p); }
  return p;
}
export class HandPass {
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(HAND_FOV, 1, 0.01, 20);
  private env: THREE.WebGLRenderer | null = null;
  constructor() {
    this.scene.name = "hand_pass";
    const key = new THREE.DirectionalLight(0xffffff, 1.6), rim = new THREE.DirectionalLight(0xbfd4ff, 0.7);
    key.position.set(-0.6, 1, 0.4); rim.position.set(1, 0.3, -1);
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x403a34, 1.1), key, rim, this.cam);
  }
  render(r: THREE.WebGLRenderer, aspect: number, fov = HAND_FOV, ready?: () => void) {
    if (this.env !== r) { this.env = r; void room(r).then((t) => { this.scene.environment = t; ready?.(); }).catch(() => {}); }
    this.cam.aspect = aspect; this.cam.fov = fov; this.cam.updateProjectionMatrix();
    const auto = r.autoClear; r.autoClear = false; r.clearDepth(); lightHand(r, this.scene, () => r.render(this.scene, this.cam)); r.autoClear = auto;
  }
}
