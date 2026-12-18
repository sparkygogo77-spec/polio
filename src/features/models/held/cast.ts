import * as THREE from "three";
import type { SkinBody } from "@/features/skins/body";
import type { HeldCopy } from "./item";

const smooth = (a: number, b: number, x: number) => {
  const u = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

/** The original stones stay on the skin. Only the projected geometry aims independently of a bent wrist. */
export function project(c: HeldCopy, frame: THREE.Object3D, pitch: number, first = false) {
  const axis = c.castAxis;
  if (!axis?.parent) return;
  const world = frame.getWorldQuaternion(new THREE.Quaternion());
  world.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, first ? Math.PI : 0, 0, "YXZ")));
  axis.quaternion.copy(axis.parent.getWorldQuaternion(new THREE.Quaternion())).invert().multiply(world);
}

/** Pose in the same clock as the wearable's animation, including a paused frame. Feet remain under walk control. */
export function castPose(b: SkinBody, c: HeldCopy, aim: number, pitch: number, breath: number, follow: number) {
  const clock = c.shot.clock();
  if (!clock || !clock.long) return false;
  const n = clock.name, ring = c.kind === "ring", snap = /_snap$/i.test(n);
  const charge = /_charge(?:_|$)/i.test(n), beam = /_beam$/i.test(n), over = /_overcharge$/i.test(n);
  const fist = /_fist$/i.test(n), fire = /_fire$/i.test(n);
  if (!(ring ? charge || beam || over || fire : snap || fist)) return false;
  const t = clock.at / clock.long, side = ring ? -1 : 1;
  const ramp = (a: number, z: number) => smooth(a, z, t);
  const peak = (a: number, p: number, z: number) => ramp(a, p) * (1 - ramp(p, z));
  const pulse = Math.sin(t * Math.PI * 2);
  const heavy = !!c.castAxis;
  const prepare = charge ? peak(0, .28, .83) : snap ? peak(0, .5, .65) : fire ? peak(0, .22, .42) : 0;
  const drive = beam ? 1 : over ? .78 + .17 * pulse : charge ? ramp(.46, .94) :
    snap ? peak(.52, .65, .82) : fist ? peak(.28, .58, .88) : heavy ? peak(.22, .42, .85) : peak(.06, .35, .72);
  const kick = fire ? (heavy ? peak(.42, .51, .76) : peak(.35, .51, .78)) : 0;
  const lift = charge ? ramp(0, .15) * (1 - ramp(.92, 1)) : Math.max(aim, fire ? ramp(0, .27) * (1 - ramp(.75, 1)) : 0);
  const turn = side * (.21 * prepare - .22 * drive + .09 * kick - .055 * lift);
  b.upper.rotation.y += (turn - b.upper.rotation.y) * follow;
  const active = ring ? b.right : b.left, free = ring ? b.left : b.right;
  const angle = THREE.MathUtils.clamp(pitch, -1.4, 1.4);
  const reach = .41 + .136 * drive - .085 * prepare - .073 * kick;
  const h = snap ? .09 + .105 * prepare - .071 * drive : charge ? -.13 + .11 * drive : -.044 + .04 * drive + .05 * kick;
  const goal = new THREE.Vector3(side * ((snap ? .43 : .35) + .085 * prepare + .11 * Math.abs(Math.sin(angle))), 1.375 + breath + h + Math.sin(angle) * reach, Math.cos(angle) * reach);
  const swing = Math.sin(b.stride) * .2;
  const hand = new THREE.Vector3(side * .39, .84, .05 - side * swing).lerp(goal, lift);
  active.reach(hand, follow);
  const brace = lift * (charge ? .94 : snap ? .4 : .46 + .45 * drive);
  free.reach(new THREE.Vector3(-side * .39, .83, .03 + side * swing).lerp(new THREE.Vector3(-side * .28, 1.17 + .07 * prepare, .36 - .11 * drive), brace), follow);
  return true;
}
