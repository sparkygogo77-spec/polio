/**
 * 🎭 SKINFIT: you, in third person, with a held thing in your hands. Both fists sit on it: a pistol held out in two hands, a
 * rifle at the shoulder with the body turned side on, a lantern in the left hand, a gauntlet worn, a ring held out.
 */
import * as THREE from "three";
import { computeThirdPersonSlidePose } from "../../play/slidePose";
import { parts } from "@/features/skins/layout";
import { SkinBody, partBox } from "@/features/skins/body";
import { castPose, project } from "./cast";
import type { V3 } from "./fit";
import { scaleWorldGun, upright } from "./hands";
import { HandPath, stepReach } from "../../play/handMoves";
import { hang, wearOn, type HeldCopy } from "./item";

const v3 = (a: V3) => new THREE.Vector3(...a), mix = (a: V3, b: V3, k: number) => v3(a).lerp(v3(b), k), Y = new THREE.Vector3(0, 1, 0);
export type ManIn = { slide?: number; /** the jump out of a slide: the legs pushing off, then drawn up (0 to 1 each) */ hop?: { push: number; tuck: number }; dt: number; /** blocks a second */ speed: number; /** 0 carried, 1 aimed or raised */ aim: number; /** how far up he looks, radians */ pitch?: number; swing?: number; lit?: boolean; /** the gun's size in his hands, and its thickness (1: its own) */ tpScale?: number; tpWidth?: number };

// The skin owns the leg and its materials. Keep the two cut sections inside
// that same skin so a skin swap also retires their geometry.
function bendKnee(slab: THREE.Object3D, angle: number) {
  let joint = slab.getObjectByName("slide knee");
  if (!joint && !angle) return;
  if (!joint) {
    joint = new THREE.Group();
    joint.name = "slide knee";
    joint.position.y = -6/16;
    const part = parts(false).find(p => p.id === "leftLeg")!;
    for (const source of [...slab.children]) {
      if (!(source instanceof THREE.Mesh)) continue;
      const layer = source.name.endsWith(" over") ? "over" : "base";
      const grow = layer === "over" ? part.grow*2 : 0;
      const upper = new THREE.Mesh(partBox(part, layer, 0, 7, grow), source.material);
      const lower = new THREE.Mesh(partBox(part, layer, 5, 12, grow), source.material);
      upper.name = "slide thigh";
      upper.position.y = -3.5/16;
      lower.position.y = -2.5/16;
      upper.castShadow = lower.castShadow = true;
      slab.add(upper);
      joint.add(lower);
    }
    slab.add(joint);
  }
  joint.rotation.x = angle;
  for (const child of slab.children) {
    child.visible = child === joint || child.name === "slide thigh" ? !!angle : !angle;
  }
}

/** 🎬 C131MOVES: the point nearest `p` on the way to `to` that an arm of `long` from `from` reaches; where none is, the nearest it gets. (Tenths of the way
 *  were tried before, and when none would do the hand sprang most of the way back.) */
function withinReach(p: THREE.Vector3, to: THREE.Vector3, from: THREE.Vector3, long: number): THREE.Vector3 {
  if (p.distanceTo(from) <= long) return p;
  const way = to.clone().sub(p), top = THREE.MathUtils.clamp(from.clone().sub(p).dot(way) / Math.max(1e-9, way.lengthSq()), 0, 0.72), at = new THREE.Vector3();
  if (at.copy(p).addScaledVector(way, top).distanceTo(from) > long) return at;
  let lo = 0, hi = top; for (let n = 0; n < 10; n++) { const m = (lo + hi) / 2; if (at.copy(p).addScaledVector(way, m).distanceTo(from) > long) lo = m; else hi = m; }
  return at.copy(p).addScaledVector(way, hi);
}
export class HeldMan {
  readonly body = new SkinBody();
  item: HeldCopy | null = null;
  private pivot = new THREE.Group();
  private on: THREE.Object3D | null = null;
  private fresh = true;
  private clock = 0;
  /** How far each fist is from where it should hold, in blocks (tests). */
  /** How far each hand is onto the magazine and the bolt, and where those are. */
  private hand = { look: 0, load: 0, two: 0, mag: 0, bolt: 0, side: "right" as "left" | "right", magAt: null as THREE.Vector3 | null, boltAt: null as THREE.Vector3 | null, magPath: new HandPath(), boltPath: new HandPath() };
  miss = { right: 0, left: 0 };
  get root() { return this.body.root; }
  constructor() { this.body.hold.add(this.pivot); }
  /** Takes a copy in hand (its own: it is let go of with the next one). */
  hold(c: HeldCopy | null) {
    this.item?.dispose(); this.on?.removeFromParent(); this.pivot.clear(); this.pivot.scale.setScalar(1); this.item = c; this.on = null; this.fresh = true;
    if (!c) return;
    if (c.kind === "glove") this.on = wearOn(this.body.left.hand, c);
    else if (c.kind === "ring") this.on = wearOn(this.body.right.hand, c);
    else this.pivot.add(c.kind === "lantern" ? hang(c, 0.4) : c.kind === "gun" ? c.root : upright(c, 0.55));
  }
  pose(i: ManIn) {
    const b = this.body, c = this.item, k = this.fresh ? 1 : 1 - Math.exp(-i.dt * 12), e = i.aim, pitch = i.pitch ?? 0, s = Math.sin((i.swing ?? 0) * Math.PI);
    this.clock += i.dt; this.fresh = false;
    const slide = computeThirdPersonSlidePose(i.slide ?? 0, c?.kind === "gun");
    const { push = 0, tuck = 0 } = i.hop ?? {};
    b.walk(i.speed * (1 - Math.max(slide.blend, push, tuck)), i.dt);
    // The skin uses rigid legs. Rotate each at its hip and pivot the chest about the belt.
    const hip = .75, angle = -slide.recline;
    b.upper.rotation.x = angle;
    b.upper.position.set(0, hip*(1-Math.cos(angle))-slide.drop, -hip*Math.sin(angle));
    b.head.position.set(0, hip*(1+Math.cos(angle))-slide.drop, hip*Math.sin(angle));
    for (const [name, swing] of [["right leg", slide.lead + .5*push - .6*tuck], ["left leg", slide.thigh + .3*push - 1.05*tuck]] as const) {
      const slab = b.root.getObjectByName(name)?.parent;
      if (slab && name === "left leg") bendKnee(slab, Math.min(2.05, slide.tuck + 1.45*tuck));
      const leg = slab?.parent;
      if (leg) {
        leg.position.y = hip-slide.drop;
        leg.rotation.x += swing;
      }
    }
    const breath = Math.sin(this.clock * 1.7) * 0.006;
    /* the resized gun has already sent his left hand to its foregrip or magazine */
    let yaw = 0, sent = false;
    this.miss = { right: 0, left: 0 };
    const casting = c && (c.kind === "ring" || c.kind === "glove") && castPose(b, c, e, pitch, breath, 1 - (1 - k) ** 2);
    if (c?.kind === "gun" && c.m.gun) {
      const f = c.m.gun, H = this.hand;
      H.look = stepReach(H.look, /inspect/i.test(c.shot.now) ? 1 : 0, i.dt, 0.22); H.load = stepReach(H.load, /reload|inspect/i.test(c.shot.now) ? 1 : 0, i.dt, 0.22);
      const load = THREE.MathUtils.smoothstep(H.load, 0, 1), up = Math.max(slide.track, THREE.MathUtils.lerp(e, Math.min(e, 0.35), THREE.MathUtils.smoothstep(H.look, 0, 1)));
      yaw = f.long ? -0.45 - 0.3 * up : -0.12 * (1 - up);
      b.upper.rotation.y += (yaw - b.upper.rotation.y) * k;
      const turn = -b.upper.rotation.y;
      /* along the barrel, in his own space: low and ready, or at what he looks at; then in the turned upper body's */
      const want = mix([0.2, -0.52, 0.82], [0, Math.sin(pitch), Math.cos(pitch)], THREE.MathUtils.lerp(up, Math.max(.75, up), load)).normalize().applyAxisAngle(new THREE.Vector3(1,0,0), slide.recline).applyAxisAngle(Y, turn);
      const main = f.long ? mix([-0.22, 1.1, 0.14], [-0.17, 1.31, 0.13], up) : mix([-0.2, 1.06, 0.36], [-0.035, 1.37 + Math.sin(pitch) * 0.2, 0.42], up);
      /* 🎬 C131MOVES: a reload while he aims stays at his eye, as in your own view */
      if (load) main.lerp(v3(f.long ? [-0.2, 1.18, 0.14] : [-0.1, 1.2, 0.34]), 0.8 * (1 - up) * load);
      main.y += breath;
      const top = new THREE.Vector3(0, 1, 0).addScaledVector(want, -want.y).normalize(), side = new THREE.Vector3().crossVectors(want, top), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(want, top, side));
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), slide.cant));
      const z = f.scale / 0.9375, P = this.pivot;
      /* Long-stocked rifles/snipers (AWM, DSR-50): seat the buttstock in front of the right shoulder pocket instead of
         driving it backward through Steve's right upper arm/sleeve (z ∈ [-0.125, +0.125]), keeping the grip within arm reach. */
      if (f.long) {
        const stockBack = Math.max(0, f.grip[0] - (c.m.all?.min.x ?? f.grip[0])) * z;
        const buttZ = main.z - want.z * stockBack;
        const needZ = Math.max(0, 0.13 - buttZ);
        if (needZ > 0) {
          main.z += needZ;
          main.x += Math.min(0.07, needZ * 0.22);
          const sh = b.right.root.position;
          const off = main.clone().sub(sh);
          if (off.length() > 0.52) main.copy(sh).add(off.setLength(0.52));
        }
      }
      P.scale.setScalar(z); P.quaternion.slerp(q, Math.max(k, slide.track));
      P.position.lerp(main.clone().sub(v3(f.grip).multiplyScalar(z).applyQuaternion(P.quaternion)), Math.max(k, slide.track)); P.updateMatrix();
      /* One update of the gun's matrices a frame: a resized gun gets it from scaleWorldGun, any other here. The
         answers below are in the gun's own space, so they hold after it is resized. */
      const { tpScale = 1, tpWidth = 1 } = i, sized = (Number.isFinite(tpScale) && tpScale !== 1) || (Number.isFinite(tpWidth) && tpWidth !== 1);
      scaleWorldGun(this, e, tpScale, tpWidth);
      if (!sized) c.root.updateWorldMatrix(true, true);
      const R = c.follow.now(f.grip, false).applyMatrix4(P.matrix), mag = c.follow.magOut(false);
      /* 🎬 C131MOVES: each hand travels to the magazine and the bolt and back; it used to be there from one frame to the next */
      const work = c.boltHand?.(false), at = (p: THREE.Vector3 | null | undefined, path: HandPath) => (p ? new THREE.Vector3(...path.step(p.applyMatrix4(P.matrix).toArray(), i.dt, 0.05)) : null);
      if (mag) { if (!H.mag) H.magPath.reset(); H.magAt = at(mag, H.magPath); }
      if (work) { if (!H.bolt) H.boltPath.reset(); H.boltAt = at(work.point, H.boltPath); H.side = work.side; }
      H.mag = stepReach(H.mag, mag ? 1 : 0, i.dt, 0.28); H.bolt = stepReach(H.bolt, work?.amount ?? 0, i.dt, 0.18);
      const onMag = H.magAt ? THREE.MathUtils.smoothstep(H.mag, 0, 1) : 0, onBolt = H.boltAt ? H.bolt : 0, rack = H.side === "left" ? onBolt * (1 - onMag) : 0;
      if (onBolt && H.side === "right") { R.lerp(H.boltAt!, onBolt); R.y += 0.03 * Math.sin(Math.PI * onBolt); }
      b.right.reach(R, 1);
      const L = c.follow.now(f.off, false).add(c.pumped?.(false) ?? new THREE.Vector3()).applyMatrix4(P.matrix), busy = Math.max(onMag, rack);
      if (!f.long) L.x += 0.07;
      if (onMag) L.lerp(H.magAt!, onMag);
      if (rack) L.lerp(H.boltAt!, rack);
      const two = f.long || up > 0.3 || busy > 0;
      H.two = stepReach(H.two, two ? 1 : 0, i.dt, 0.3);
      /* FABLEGUNS: a gun J resized was sent its left hand by scaleWorldGun above, as on the live site (there it goes
         straight to the foregrip or the magazine); every other gun's left hand travels there and back. The points
         here are the gun's at its own size, as both sides had them: on a resized gun the bolt hand is off by the resize. */
      sent = sized && (f.long || e > 0.3 || !!mag);
      if (sent) { /* nothing left to do for it */ }
      else if (two) {
        /* a hand that cannot reach that far slides back along the gun, just as far as it must */
        L.copy(withinReach(L, R, b.left.root.position, 0.555));
        b.left.reach(L, Math.max(k, 0.5 * (1 - busy) + busy * (1 - Math.exp(-i.dt * 30))) * THREE.MathUtils.smoothstep(H.two, 0, 1));
      } else b.rest(k * (1 - THREE.MathUtils.smoothstep(H.two, 0, 1)), "left");
      /* both sides of a miss bring their own parents up to date: the whole body need not be */
      this.miss = { right: b.right.miss(b.upper.localToWorld(R.clone())), left: sent ? this.miss.left : two ? b.left.miss(b.upper.localToWorld(L.clone())) : 0 };
    } else if (!casting) {
      b.upper.rotation.y *= 1 - k;
      if (c?.kind === "glove") { b.left.reach(e > 0.05 ? mix([0.39, 0.9, 0.12], [0.24, 1.46 + breath + 0.05 * s, 0.4], e) : v3([0.39, 0.84, -Math.sin(b.stride) * 0.2 + 0.05]), k); b.rest(k, "right"); }
      else if (c?.kind === "ring") { b.right.reach(e > 0.05 ? mix([-0.39, 0.9, 0.12], [-0.22, 1.36 + breath + Math.sin(pitch) * 0.4, 0.5 - 0.1 * s], e) : v3([-0.39, 0.84, Math.sin(b.stride) * 0.2 + 0.05]), k); b.rest(k, "left"); }
      else if (c?.kind === "lantern") { const at = mix([0.4, 1.02 + breath, 0.36], [0.28, 1.5 + breath + 0.06 * s, 0.4], e); b.left.reach(at, k); this.pivot.position.lerp(at, k); this.pivot.quaternion.identity(); c.glow(!!i.lit); b.rest(k, "right"); }
      else if (c) { const at = mix([-0.36, 0.98 + breath, 0.36], [-0.2, 1.3, 0.42], Math.max(e, s)); b.right.reach(at, k); this.pivot.position.lerp(at, k); this.pivot.rotation.set(0.25 + 1.1 * s, 0, 0); b.rest(k, "left"); }
      else b.rest(k);
    }
    if (slide.blend && !casting) {
      if (!sent) b.left.reach(v3([.48,.88,-.24]), slide.blend);
      if (!c) b.right.reach(v3([-.46,1.1,.42]), slide.blend);
    }
    if (c?.castAxis) project(c, b.root, pitch);
    b.head.rotation.x += (-pitch - b.head.rotation.x) * k;
  }
  dispose() { this.hold(null); this.body.dispose(); }
}
