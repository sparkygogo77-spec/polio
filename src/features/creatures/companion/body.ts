/**
 * 🧱 SANDROUNDS: the person's body (J, 12 Dec 2026: "a 1 to 1 simulated character so i can see the hand placement which is
 * just as important"): the villager 🔨 ANVIL named (Chud first), a cube model with pixel textures, now with a player's
 * arms and legs. Each arm has a shoulder and an elbow and puts its fist exactly on the point it is given.
 */
import * as THREE from "three";
import { noisy, pixelBox, type Face } from "@/features/models/anvil/pixels";
import { elbow } from "./brain";

type Paint = Parameters<typeof pixelBox>[4];
const SKIN = "#bd8b6d", ROBE = "#6b4a33", TRIM = "#4f3524", LEG = "#5a4a3c";
/** An arm: shoulder to elbow, elbow to the middle of the fist. */
export const UPPER = 6 / 16, FORE = 4.6 / 16;
const DOWN = new THREE.Vector3(0, -1, 0);

export class Arm {
  readonly root = new THREE.Group();
  readonly fore = new THREE.Group();
  readonly fist = new THREE.Group();
  private want = new THREE.Vector3();
  private at = new THREE.Vector3(0, -0.6, 0.02);
  constructor(readonly side: 1 | -1) {
    this.root.name = side < 0 ? "arm_right" : "arm_left";
    this.root.position.set((side * 6) / 16, 22 / 16, 0);
    const sleeve: Paint = (c, w, h, f) => { noisy(ROBE, 0.1, 41)(c, w, h, f); if (f !== "top" && f !== "bottom") { c.fillStyle = TRIM; c.fillRect(0, h - 1, w, 1); } };
    const upper = pixelBox(4, 7, 4, [0, -6, 0], sleeve, 0.12); upper.name = "upper arm";
    const lower = pixelBox(4, 6.6, 4, [0, -6.6, 0], noisy(SKIN, 0.07, 22)); lower.name = "forearm and fist";
    this.fore.position.y = -UPPER; this.fist.position.y = -FORE;
    this.fore.add(lower, this.fist); this.root.add(upper, this.fore);
  }
  /** Its fist goes to `p` (in the body's space); `fast` 0..1 of the way this frame. */
  reach(p: THREE.Vector3, fast = 1) {
    this.want.copy(p).sub(this.root.position);
    this.at.lerp(this.want, fast);
    const d = this.at.length(), dir = this.at.clone().normalize();
    const e = elbow(UPPER, FORE, d);
    /* the elbow hangs down, out and a little back, as an elbow does */
    const pole = new THREE.Vector3(this.side * 0.75, -0.8, -0.45), off = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = dir.clone().multiplyScalar(e.along).addScaledVector(off, e.off), T = dir.clone().multiplyScalar(e.reach);
    this.root.quaternion.setFromUnitVectors(DOWN, E.clone().normalize());
    const f = new THREE.Quaternion().setFromUnitVectors(DOWN, T.sub(E).normalize());
    this.fore.quaternion.copy(this.root.quaternion).invert().multiply(f);
  }
  /** How far the fist is from a point of the world. */
  miss(p: THREE.Vector3) { return this.fist.getWorldPosition(new THREE.Vector3()).distanceTo(p); }
}

export class PersonBody {
  readonly root = new THREE.Group();
  /** Everything over the hips: it turns apart from the legs (a long gun is held side on). */
  readonly upper = new THREE.Group();
  readonly head = new THREE.Group();
  readonly right = new Arm(-1);
  readonly left = new Arm(1);
  /** What he holds sits in here, in the upper body's space. */
  readonly hold = new THREE.Group();
  private legs: THREE.Group[] = [];
  private body = new THREE.Group();
  stride = 0;
  constructor() {
    const face: Paint = (c, w, h, f: Face) => {
      noisy(SKIN, 0.06, 21)(c, w, h, f);
      if (f !== "front") return;
      c.fillStyle = "#4a2f20"; c.fillRect(1, 3, 6, 1);
      c.fillStyle = "#f4f4f4"; c.fillRect(1, 4, 1, 1); c.fillRect(6, 4, 1, 1);
      c.fillStyle = "#2f7d3a"; c.fillRect(2, 4, 1, 1); c.fillRect(5, 4, 1, 1);
      c.fillStyle = "#8f5f48"; c.fillRect(2, 8, 4, 1);
    };
    const robe: Paint = (c, w, h, f) => {
      noisy(ROBE, 0.1, 31)(c, w, h, f);
      if (f === "top" || f === "bottom") return;
      c.fillStyle = TRIM; c.fillRect(0, h - 1, w, 1);
      c.fillStyle = "#8b6a4c"; c.fillRect(0, h - 5, w, 1);
      if (f === "front") { c.fillStyle = TRIM; c.fillRect(Math.floor(w / 2) - 1, 0, 2, h - 5); c.fillStyle = "#c9a36a"; c.fillRect(Math.floor(w / 2) - 1, h - 5, 2, 1); }
    };
    for (const s of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set((s * 2) / 16, 12 / 16, 0);
      const m = pixelBox(4, 12, 4, [0, -12, 0], (c, w, h, f) => { noisy(LEG, 0.1, 5 + s)(c, w, h, f); if (f !== "top") { c.fillStyle = "#2e2620"; c.fillRect(0, h - 2, w, 2); } });
      m.name = s < 0 ? "right leg" : "left leg";
      leg.add(m); this.legs.push(leg); this.body.add(leg);
    }
    const torso = pixelBox(8, 15, 5, [0, 9, 0], robe, 0.3); torso.name = "robe";
    this.head.name = "head"; this.head.position.y = 24 / 16;
    const skull = pixelBox(8, 10, 8, [0, 0, 0], face), nose = pixelBox(2, 4, 2, [0, -1, 5], noisy("#a87658", 0.05, 8));
    skull.name = "head"; nose.name = "nose";
    this.head.add(skull, nose);
    this.hold.name = "in his hands";
    this.upper.add(torso, this.right.root, this.left.root, this.hold);
    this.body.add(this.upper, this.head);
    this.body.scale.setScalar(0.9375);
    this.root.add(this.body);
    this.rest(1);
  }
  /** A point of the world in the upper body's space. */
  local(p: THREE.Vector3) { return this.upper.worldToLocal(p.clone()); }
  /** Arms down, swinging with his steps. */
  rest(k: number, which: "both" | "left" | "right" = "both") {
    const s = Math.sin(this.stride) * 0.28, v = new THREE.Vector3();
    if (which !== "left") this.right.reach(v.set(-0.4, 0.76, s + 0.03), k);
    if (which !== "right") this.left.reach(v.set(0.4, 0.76, -s + 0.03), k);
  }
  /** Legs: `v` blocks a second. */
  walk(v: number, dt: number) {
    this.stride += dt * v * 3.1;
    const a = Math.min(0.85, v * 0.24) * Math.sin(this.stride);
    this.legs[0]!.rotation.x = a; this.legs[1]!.rotation.x = -a;
    if (v < 0.05) for (const l of this.legs) l.rotation.x *= 0.8;
  }
}
