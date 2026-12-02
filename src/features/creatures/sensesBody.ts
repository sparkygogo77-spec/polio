/**
 * 👁 SENSES: reads a model's senses off its own bones and meshes, so any model works (🧰 MODELFIX's giant crocodile
 * too, when it lands): its eyes (bones or meshes named eye…, else either side of its head), its ear (ear…, else its
 * head: a snake hears through its jaw), its striking part (jaw, claw, pincer, fang, tusk, beak…, else its head, else
 * the front of its body), and its body as boxes on the ground (a skinned model: round each bone, so a curled snake's
 * body is where its bones are; else each mesh's box).
 */
import * as THREE from "three";
import { eyeDirs, type V3 } from "./senses";

const EYE = /(^|[^a-z])(eye|eyes|eyeball|oculus)([^a-z]|$)|eye_?[lr]([^a-z]|$)|(^|[^a-z])[lr]_?eye/i;
const NOT_EYE = /lid|brow|lash|socket|ring|stalk_?base/i;
const EAR = /(^|[^a-z])(ear|ears|tympan\w*)([^a-z]|$)|ear_?[lr]([^a-z]|$)|(^|[^a-z])[lr]_?ear([^a-z]|$)/i;
const HEAD = /(^|[^a-z])(head|skull)([^a-z]|$)|_head\d*$/i;
const STRIKE = /claw|pincer|chela|cheliped|jaw|mouth|fang|tusk|beak|teeth|tooth|mandible|horn|fist|snout/i;

export type Rig = { eyes: THREE.Object3D[]; ears: THREE.Object3D[]; head: THREE.Object3D | null; strikers: THREE.Object3D[]; parts: THREE.Object3D[]; skinned: boolean };
const rigs = new WeakMap<THREE.Object3D, Rig>();

/** What senses it has, found once per model (`skip`: props and set pieces that are not its body). */
export function rigOf(root: THREE.Object3D, skip: (o: THREE.Object3D) => boolean = () => false): Rig {
  const had = rigs.get(root);
  if (had) return had;
  const eyes: THREE.Object3D[] = [], ears: THREE.Object3D[] = [], strikers: THREE.Object3D[] = [], meshes: THREE.Object3D[] = [], bones: THREE.Object3D[] = [];
  let head: THREE.Object3D | null = null;
  const walk = (o: THREE.Object3D) => {
    if (skip(o)) return;
    const n = o.name || "";
    if (EYE.test(n) && !NOT_EYE.test(n)) eyes.push(o);
    if (EAR.test(n) && !/year|bear|gear|spear|clear|near|rear|pearl/i.test(n)) ears.push(o);
    if (!head && HEAD.test(n) && !/headlight|header/i.test(n)) head = o;
    if (STRIKE.test(n)) strikers.push(o);
    if ((o as THREE.Bone).isBone) bones.push(o);
    else if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o);
    for (const c of o.children) walk(c);
  };
  walk(root);
  const skinned = bones.length >= 3;
  const step = (list: THREE.Object3D[], most: number) => list.length <= most ? list : list.filter((_, i) => i % Math.ceil(list.length / most) === 0);
  const rig: Rig = { eyes, ears, head, strikers, parts: skinned ? step(bones, 72) : step(meshes, 60), skinned };
  rigs.set(root, rig);
  return rig;
}

export type Shape = {
  /** Its eyes (world) and each one's cone axis; its ear; its feet (on the ground under its centre). */
  eyes: { at: V3; dir: V3 }[]; ear: V3; feet: V3;
  /** Its striking part: world, and as [side, forward] from its centre in its frame (fight.ts `tip`). */
  tipAt: V3; tip: [number, number];
  /** Its body as boxes on the ground, from its centre ([minX, minZ, maxX, maxZ]); and half its body's narrower side. */
  body: [number, number, number, number][]; core: number;
  /** Its head's height over its feet. */
  headY: number;
};

const v = new THREE.Vector3(), box = new THREE.Box3();
const arr = (p: THREE.Vector3): V3 => [p.x, p.y, p.z];

/**
 * Its shape now, for a creature at (x, y, z) facing world yaw `heading` with its head turned `headYaw`, radius `r`,
 * eyes turned out `axis` degrees each.
 */
export function shapeOf(rig: Rig, root: THREE.Object3D, at: { x: number; y: number; z: number }, heading: number, headYaw: number, axis: number, r: number): Shape {
  root.updateMatrixWorld(true);
  const s = Math.sin(heading), c = Math.cos(heading);
  const local = (p: V3): [number, number] => { const dx = p[0] - at.x, dz = p[2] - at.z; return [c * dx - s * dz, s * dx + c * dz]; };
  /* Its body: round each bone (a little padding: the flesh round it), or each mesh's box. */
  const pad = 0.05 + 0.08 * r;
  const body: [number, number, number, number][] = [];
  let top = at.y, fwdMax = -Infinity, front: V3 = [at.x + s * r, at.y + r * 0.5, at.z + c * r];
  let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  const grow = (x0: number, z0: number, x1: number, z1: number, y: number) => {
    body.push([x0 - at.x, z0 - at.z, x1 - at.x, z1 - at.z]);
    for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]] as [number, number][]) {
      const [sd, fw] = local([px, y, pz]);
      lo = [Math.min(lo[0]!, sd), Math.min(lo[1]!, fw)]; hi = [Math.max(hi[0]!, sd), Math.max(hi[1]!, fw)];
      if (fw > fwdMax) { fwdMax = fw; front = [px, y, pz]; }
    }
    top = Math.max(top, y);
  };
  for (const o of rig.parts) {
    if (rig.skinned) { o.getWorldPosition(v); grow(v.x - pad, v.z - pad, v.x + pad, v.z + pad, v.y); }
    else { box.setFromObject(o, false); if (!box.isEmpty()) grow(box.min.x, box.min.z, box.max.x, box.max.z, (box.min.y + box.max.y) / 2); }
  }
  if (!body.length) { body.push([-r, -r, r, r]); lo = [-r, -r]; hi = [r, r]; }
  const core = Math.max(0.15, Math.min(hi[0]! - lo[0]!, hi[1]! - lo[1]!) / 2);
  /* Its head: the head part, else the front of its body. */
  const headP: V3 = rig.head ? arr(rig.head.getWorldPosition(v)) : front;
  /* Its striking part: the one furthest forward (a claw's tip, a jaw's end), else its head, else its body's front. */
  let tipAt: V3 = headP, best = -Infinity;
  for (const o of rig.strikers) {
    const p = arr(o.getWorldPosition(v));
    o.traverse((k) => { if (k !== o && (k as THREE.Bone).isBone) { const q = arr(k.getWorldPosition(v)); if (local(q)[1] > local(p)[1]) { p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; } } });
    if ((o as THREE.Mesh).isMesh) { box.setFromObject(o, false); if (!box.isEmpty()) for (const x of [box.min.x, box.max.x]) for (const z of [box.min.z, box.max.z]) { const q: V3 = [x, (box.min.y + box.max.y) / 2, z]; if (local(q)[1] > local(p)[1]) { p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; } } }
    const fw = local(p)[1];
    if (fw > best) { best = fw; tipAt = p; }
  }
  if (!rig.strikers.length && !rig.head) tipAt = front;
  /* Its eyes: two eye parts (left and right), else either side of its head; each looks out by `axis`. */
  const [dl, dr] = eyeDirs(heading + headYaw, axis);
  let eyeAt: V3[];
  const found = rig.eyes.map((o) => arr(o.getWorldPosition(v))).sort((a, b) => local(b)[0] - local(a)[0]);
  if (found.length >= 2) eyeAt = [found[0]!, found[found.length - 1]!];
  else {
    const w = Math.max(0.05, Math.min(core, 0.12 * r + 0.05)), h = heading + headYaw, hs = Math.sin(h), hc = Math.cos(h);
    const mid = found[0] ?? headP;
    eyeAt = [[mid[0] + hc * w, mid[1], mid[2] - hs * w], [mid[0] - hc * w, mid[1], mid[2] + hs * w]];
  }
  /* The eye on its left (positive side) looks out to the left. */
  const eyes = local(eyeAt[0]!)[0] >= local(eyeAt[1]!)[0] ? [{ at: eyeAt[0]!, dir: dl }, { at: eyeAt[1]!, dir: dr }] : [{ at: eyeAt[0]!, dir: dr }, { at: eyeAt[1]!, dir: dl }];
  const ear: V3 = rig.ears.length ? arr(rig.ears[0]!.getWorldPosition(v)) : headP;
  return { eyes, ear, feet: [at.x, at.y, at.z], tipAt, tip: local(tipAt), body, core, headY: Math.max(0, headP[1] - at.y) || top - at.y };
}
