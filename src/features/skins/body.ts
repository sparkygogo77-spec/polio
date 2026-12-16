/**
 * 🎭 SKINFIT: a player in the skin you wear, and his arm by itself. The shape is the game's player (a head, a body, two arms
 * and two legs, each with its outer layer), the pictures come straight off the skin file. One thing is ours: the arms bend at
 * the elbow, so a fist can sit exactly on a grip (J, 12 Dec, on the person in the sandbox: "i can see the hand placement
 * which is just as important").
 *
 * The wearer faces +z, his right is -x, his feet are at 0. One skin pixel is a sixteenth of a block.
 */
import * as THREE from "three";
import { elbow } from "@/features/creatures/companion/brain";
import { SIZE, parts, rectOf, type Layer, type PartDef, type PartId, type Side } from "./layout";
import { onWorn, type Wear } from "./worn";

/** three's BoxGeometry draws its sides in this order, each from its top left corner as seen from outside. */
const ORDER: Side[] = ["left", "right", "top", "bottom", "front", "back"];
const PX = 1 / 16;
/** The shoulder is 2 px under the arm's top; the elbow 5 px under that; the middle of the fist 4 px further. */
export const UPPER = 5 * PX, FORE = 4 * PX, FIST = UPPER + FORE, ARM_END = 10 * PX;

/** The rows `r0` to `r1` of a part as a box, its middle at 0, painted from the skin. A cut end takes the row it was cut at. */
export function partBox(part: PartDef, layer: Layer, r0 = 0, r1 = part.size[1], grow = 0): THREE.BoxGeometry {
  const [w, h, d] = part.size, g = new THREE.BoxGeometry((w + grow) * PX, (r1 - r0 + grow) * PX, (d + grow) * PX), uv = g.attributes.uv as THREE.BufferAttribute;
  ORDER.forEach((side, f) => {
    const end = side === "top" ? r0 > 0 : side === "bottom" ? r1 < h : false, c = rectOf(part, layer, end ? "front" : side), e = 0.02;
    let y0 = c.y, y1 = c.y + c.h;
    if (end) { y0 = c.y + (side === "top" ? r0 : r1 - 1) + 0.4; y1 = y0 + 0.2; } else if (side !== "top" && side !== "bottom") { y0 = c.y + r0; y1 = c.y + r1; }
    const u0 = (c.x + e) / SIZE, u1 = (c.x + c.w - e) / SIZE, v0 = 1 - (y0 + e) / SIZE, v1 = 1 - (y1 - e) / SIZE;
    [[u0, v0], [u1, v0], [u0, v1], [u1, v1]].forEach(([u, v], i) => uv.setXY(f * 4 + i, u!, v!));
  });
  return g;
}

export type Coat = { inner: THREE.Material; outer: THREE.Material };
/** The two materials a worn skin is drawn with. `over`: drawn over the world whatever stands before it. */
export function coat(w: Wear, over = false): Coat {
  const on = { map: w.tex, depthTest: !over, depthWrite: !over, fog: !over };
  return { inner: new THREE.MeshLambertMaterial(on), outer: new THREE.MeshLambertMaterial({ ...on, alphaTest: 0.5, side: over ? THREE.FrontSide : THREE.DoubleSide }) };
}
const growOf = (p: PartDef) => p.grow * 2 + (/Arm/.test(p.id) ? 0.06 : 0);
/** Both layers of rows `r0` to `r1`, hung so that row `at` is at 0. */
function slab(part: PartDef, c: Coat, r0: number, r1: number, at: number, name: string): THREE.Group {
  const g = new THREE.Group();
  for (const layer of ["base", "over"] as Layer[]) {
    const m = new THREE.Mesh(partBox(part, layer, r0, r1, layer === "over" ? growOf(part) : 0), layer === "base" ? c.inner : c.outer);
    m.position.y = (at - (r0 + r1) / 2) * PX; m.name = layer === "base" ? name : `${name} over`;
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m);
  }
  return g;
}
const free = (o: THREE.Object3D) => o.traverse((x) => (x as THREE.Mesh).geometry?.dispose());

/** One straight arm, its shoulder at 0, hanging down -y, its front +z. What is worn on it goes in `hand`. */
export class SkinArm {
  readonly group = new THREE.Group();
  /** At the arm's end, turned as the arm is. */
  readonly hand = new THREE.Group();
  private limb: THREE.Group | null = null;
  private c: Coat | null = null;
  private off: () => void;
  constructor(readonly side: 1 | -1, private over = false, /** the arm's middle is this far from its shoulder across (the game's own is 1 px) */ private across = 0) {
    this.group.name = side < 0 ? "right arm" : "left arm";
    this.hand.position.set(across, -ARM_END, 0); this.group.add(this.hand);
    this.off = onWorn((w) => this.wear(w));
  }
  private wear(w: Wear) {
    if (this.limb) { free(this.limb); this.limb.removeFromParent(); }
    if (!this.c) { this.c = coat(w, this.over); /* the hand's own pass is lit for metal: skin in it keeps its colour */ if (!this.over) for (const m of [this.c.inner, this.c.outer] as THREE.MeshLambertMaterial[]) m.color.setScalar(0.66); }
    this.limb = slab(parts(w.slim).find((p) => p.id === (this.side < 0 ? "rightArm" : "leftArm"))!, this.c, 0, 12, 2, this.group.name);
    this.limb.position.x = this.across * (w.slim ? 0.5 : 1);
    if (this.over) this.limb.children.forEach((m, i) => { m.renderOrder = 999 + i * 0.5; });
    this.group.add(this.limb);
  }
  /** Its fist on `fist`, its arm coming from `from`, the front of the arm turned to `front` as near as it can. */
  reach(fist: THREE.Vector3, from: THREE.Vector3, front: THREE.Vector3) {
    const y = from.clone().sub(fist).normalize(), z = front.clone().addScaledVector(y, -front.dot(y));
    if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(y, -y.z);
    z.normalize();
    this.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
    /* a smaller arm (the hand view's) still puts its fist where it is sent */
    this.group.position.copy(fist).addScaledVector(y, FIST * this.group.scale.y);
  }
  /** Its materials, given to a lamp that glows on it. */
  tint(to: THREE.MeshLambertMaterial[]) { if (this.c) to.push(this.c.inner as THREE.MeshLambertMaterial, this.c.outer as THREE.MeshLambertMaterial); }
  dispose() { this.off(); if (this.limb) free(this.limb); this.c?.inner.dispose(); this.c?.outer.dispose(); this.group.removeFromParent(); }
}

/** The six parts apart, each hung at its joint: the head by its neck, the body and the legs by their tops, the arms by the shoulder. */
export function doll(w: Wear) {
  const c = coat(w), all = parts(w.slim), by = (id: PartId) => all.find((p) => p.id === id)!, head = slab(by("head"), c, 0, 8, 8, "head");
  if (w.nose) { const n = new THREE.Mesh(new THREE.BoxGeometry(2 * PX, 4 * PX, 2 * PX), new THREE.MeshLambertMaterial({ color: w.nose })); n.name = "nose"; n.position.set(0, 1.5 * PX, 5 * PX); head.add(n); }
  return { head, body: slab(by("body"), c, 0, 12, 0, "body"), rightLeg: slab(by("rightLeg"), c, 0, 12, 0, "right leg"), leftLeg: slab(by("leftLeg"), c, 0, 12, 0, "left leg"), rightArm: slab(by("rightArm"), c, 0, 12, 2, "right arm"), leftArm: slab(by("leftArm"), c, 0, 12, 2, "left arm") };
}

const DOWN = new THREE.Vector3(0, -1, 0);
/** An arm with a shoulder and an elbow: its fist goes exactly where it is sent. */
export class BentArm {
  readonly root = new THREE.Group();
  readonly fore = new THREE.Group();
  /** The middle of the fist, and the arm's end (a glove or a ring is worn there). */
  readonly fist = new THREE.Group();
  readonly hand = new THREE.Group();
  private at = new THREE.Vector3(0, -0.54, 0.03);
  constructor(readonly side: 1 | -1) {
    this.root.name = side < 0 ? "arm_right" : "arm_left";
    this.fore.position.y = -UPPER; this.fist.position.y = -FORE; this.hand.position.y = -5 * PX;
    this.fore.add(this.fist, this.hand); this.root.add(this.fore);
  }
  dress(w: Wear, c: Coat) {
    for (const o of [this.root, this.fore]) for (const x of [...o.children]) if (x.userData.skin) { free(x); x.removeFromParent(); }
    const p = parts(w.slim).find((x) => x.id === (this.side < 0 ? "rightArm" : "leftArm"))!;
    this.root.position.set(p.at[0] * PX, 22 * PX, 0);
    /* the forearm's box starts 2 px over the elbow, so a bent elbow has no gap */
    const up = slab(p, c, 0, 7, 2, "upper arm"), fore = slab(p, c, 5, 12, 7, "forearm and fist");
    up.userData.skin = fore.userData.skin = true; this.root.add(up); this.fore.add(fore);
  }
  /** Its fist goes to `p` (in the upper body's space); `fast` 0..1 of the way this frame. */
  reach(p: THREE.Vector3, fast = 1) {
    this.at.lerp(p.clone().sub(this.root.position), fast);
    const dir = this.at.clone().normalize(), e = elbow(UPPER, FORE, this.at.length());
    /* the elbow hangs down, out and a little back, as an elbow does */
    const pole = new THREE.Vector3(this.side * 0.75, -0.8, -0.45), off = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = dir.clone().multiplyScalar(e.along).addScaledVector(off, e.off), T = dir.clone().multiplyScalar(e.reach);
    this.root.quaternion.setFromUnitVectors(DOWN, E.clone().normalize());
    this.fore.quaternion.copy(this.root.quaternion).invert().multiply(new THREE.Quaternion().setFromUnitVectors(DOWN, T.sub(E).normalize()));
  }
  /** How far the fist is from a point of the world. */
  miss(p: THREE.Vector3) { return this.fist.getWorldPosition(new THREE.Vector3()).distanceTo(p); }
}

/** The whole player. Wears what `worn.ts` says, and changes with it. */
export class SkinBody {
  readonly root = new THREE.Group();
  /** Everything over the hips: it turns apart from the legs (a long gun is held side on). */
  readonly upper = new THREE.Group();
  readonly head = new THREE.Group();
  readonly right = new BentArm(-1);
  readonly left = new BentArm(1);
  /** What he holds sits in here, in the upper body's space. */
  readonly hold = new THREE.Group();
  private legs = [new THREE.Group(), new THREE.Group()] as const;
  private man = new THREE.Group();
  private own: THREE.Object3D[] = [];
  private c: Coat | null = null;
  private noseMat = new THREE.MeshLambertMaterial();
  private off: () => void;
  stride = 0;
  worn = "";
  constructor() {
    this.root.name = "you"; this.hold.name = "in your hands"; this.head.position.y = 24 * PX; this.head.name = "head";
    this.legs.forEach((l, i) => { l.position.set((i ? 2 : -2) * PX, 12 * PX, 0); this.man.add(l); });
    this.upper.add(this.right.root, this.left.root, this.hold); this.man.add(this.upper, this.head); this.man.scale.setScalar(0.9375); this.root.add(this.man);
    this.off = onWorn((w) => this.wear(w)); this.rest(1);
  }
  private wear(w: Wear) {
    for (const o of this.own) { free(o); o.removeFromParent(); }
    this.own = []; this.worn = w.id; this.c ??= coat(w);
    const c = this.c, all = parts(w.slim), by = (id: PartId) => all.find((p) => p.id === id)!, put = (to: THREE.Object3D, o: THREE.Object3D) => { to.add(o); this.own.push(o); };
    put(this.head, slab(by("head"), c, 0, 8, 8, "head"));
    put(this.upper, slab(by("body"), c, 0, 12, 24, "body"));
    put(this.legs[0], slab(by("rightLeg"), c, 0, 12, 0, "right leg")); put(this.legs[1], slab(by("leftLeg"), c, 0, 12, 0, "left leg"));
    if (w.nose) { this.noseMat.color.set(w.nose); const n = new THREE.Mesh(new THREE.BoxGeometry(2 * PX, 4 * PX, 2 * PX), this.noseMat); n.name = "nose"; n.position.set(0, 1.5 * PX, 5 * PX); n.castShadow = true; put(this.head, n); }
    this.right.dress(w, c); this.left.dress(w, c);
  }
  /** A point of the world in the upper body's space. */
  local(p: THREE.Vector3) { return this.upper.worldToLocal(p.clone()); }
  /** Arms down, swinging with the steps. */
  rest(k: number, which: "both" | "left" | "right" = "both") {
    const s = Math.sin(this.stride) * 0.24, v = new THREE.Vector3();
    if (which !== "left") this.right.reach(v.set(-0.39, 0.83, s + 0.03), k);
    if (which !== "right") this.left.reach(v.set(0.39, 0.83, -s + 0.03), k);
  }
  /** Legs: `v` blocks a second. */
  walk(v: number, dt: number) {
    this.stride += dt * v * 2.4;
    const a = Math.min(0.75, v * 0.2) * Math.sin(this.stride);
    this.legs[0].rotation.x = -a; this.legs[1].rotation.x = a;
  }
  dispose() { this.off(); for (const o of [...this.own, this.right.root, this.left.root]) free(o); this.c?.inner.dispose(); this.c?.outer.dispose(); this.noseMat.dispose(); this.root.removeFromParent(); }
}
